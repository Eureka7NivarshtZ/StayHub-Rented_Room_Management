// API dành cho người thuê (tài khoản role=tenant).
import pool from "../config/database.js";
import { withTransaction } from "../utils/db.js";
import { id, optStr, dateStr } from "../utils/validate.js";
import { badRequest, conflict, notFound } from "../utils/http.js";
import { today } from "../utils/dates.js";

const REQUEST_SELECT = `
  SELECT rr.request_id, rr.room_id, rr.message, rr.desired_move_in, rr.status, rr.created_at, rr.responded_at,
         r.room_name, r.listed_rent, p.property_name, p.address, p.ward, lu.full_name AS landlord_name,
         (SELECT url FROM room_images ri WHERE ri.room_id=r.room_id ORDER BY ri.sort_order, ri.image_id LIMIT 1) AS cover_url,
         (SELECT COUNT(*) FROM messages m WHERE m.request_id=rr.request_id AND m.read_at IS NULL
            AND m.sender_id<>rr.tenant_user_id) AS unread_count,
         (SELECT m.body FROM messages m WHERE m.request_id=rr.request_id ORDER BY m.message_id DESC LIMIT 1) AS last_message
  FROM rental_requests rr
  JOIN rooms r ON r.room_id=rr.room_id
  JOIN properties p ON p.property_id=r.property_id
  JOIN users lu ON lu.id=p.owner_id`;

async function requestOne(userId, requestId) {
  const [rows] = await pool.query(`${REQUEST_SELECT} WHERE rr.tenant_user_id=? AND rr.request_id=?`, [userId, requestId]);
  return rows[0];
}

export async function createRequest(req, res) {
  const roomId = id(req.body.roomId, "phòng");
  const message = optStr(req.body.message, "Lời nhắn", 500);
  const desired = dateStr(req.body.desiredMoveIn, "ngày dọn vào", { required: false });
  if (desired && desired < today()) throw badRequest("Ngày dọn vào không được ở quá khứ.");
  const requestId = await withTransaction(async (conn) => {
    const [locked] = await conn.query("SELECT room_id FROM rooms WHERE room_id=? FOR UPDATE", [roomId]);
    if (!locked.length) throw notFound("Không tìm thấy phòng.");
    const [open] = await conn.query(
      `SELECT 1 FROM rooms r JOIN properties p ON p.property_id=r.property_id
       JOIN v_room_overview o ON o.room_id=r.room_id
       WHERE r.room_id=? AND r.is_listed=1 AND r.operational_status='active'
         AND o.display_room_status='vacant' AND p.ward IS NOT NULL LIMIT 1`, [roomId]);
    if (!open.length) throw conflict("Phòng này không còn nhận yêu cầu thuê.");
    const [dup] = await conn.query(
      "SELECT 1 FROM rental_requests WHERE room_id=? AND tenant_user_id=? AND status IN ('pending','accepted') LIMIT 1",
      [roomId, req.user.id]);
    if (dup.length) throw conflict("Bạn đã gửi yêu cầu cho phòng này rồi. Xem trong mục 'Yêu cầu của tôi'.");
    const [r] = await conn.query(
      "INSERT INTO rental_requests(room_id,tenant_user_id,message,desired_move_in) VALUES(?,?,?,?)",
      [roomId, req.user.id, message, desired]);
    if (message)
      await conn.query("INSERT INTO messages(request_id,sender_id,body) VALUES(?,?,?)", [r.insertId, req.user.id, message]);
    return r.insertId;
  });
  res.status(201).json({ message: "Đã gửi yêu cầu thuê. Chủ trọ sẽ phản hồi sớm.", data: await requestOne(req.user.id, requestId) });
}

export async function myRequests(req, res) {
  const [rows] = await pool.query(
    `${REQUEST_SELECT} WHERE rr.tenant_user_id=?
     ORDER BY GREATEST(rr.updated_at, COALESCE((SELECT MAX(m.created_at) FROM messages m WHERE m.request_id=rr.request_id), rr.updated_at)) DESC`,
    [req.user.id]);
  res.json({ data: rows });
}

export async function cancelRequest(req, res) {
  const rid = id(req.params.id);
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      "SELECT status FROM rental_requests WHERE request_id=? AND tenant_user_id=? FOR UPDATE", [rid, req.user.id]);
    if (!rows.length) throw notFound("Không tìm thấy yêu cầu.");
    if (!["pending", "accepted"].includes(rows[0].status)) throw conflict("Yêu cầu này đã kết thúc.");
    await conn.query("UPDATE rental_requests SET status='cancelled', responded_at=NOW() WHERE request_id=?", [rid]);
  });
  res.json({ message: "Đã hủy yêu cầu.", data: await requestOne(req.user.id, rid) });
}

/* ---------- Hợp đồng & hóa đơn của tôi (chỉ đọc) ---------- */
export async function myContracts(req, res) {
  const [rows] = await pool.query(
    `SELECT c.contract_id, r.room_name, p.property_name, p.address, lu.full_name AS landlord_name,
            c.start_date, c.end_date, c.rent_amount, c.deposit_amount, c.billing_cycle_months, c.status,
            CASE
              WHEN c.status='active' AND c.end_date IS NOT NULL AND c.end_date < CURRENT_DATE() THEN 'expired'
              WHEN c.status='active' AND c.end_date IS NOT NULL
                   AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY) THEN 'expiring'
              ELSE c.status END AS display_status
     FROM contracts c JOIN tenants t ON t.tenant_id=c.tenant_id
     JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     JOIN users lu ON lu.id=p.owner_id
     WHERE t.user_id=? ORDER BY c.start_date DESC`, [req.user.id]);
  res.json({ data: rows });
}

const INVOICE_SELECT = `
  SELECT s.invoice_id, s.invoice_code, s.period_start, s.period_end, s.issue_date, s.due_date,
         s.total_amount, s.paid_amount, s.balance, s.payment_status,
         (s.payment_status IN ('unpaid','partially_paid') AND CURRENT_DATE() > s.due_date) AS is_overdue,
         r.room_name, p.property_name
  FROM v_invoice_summary s JOIN contracts c ON c.contract_id=s.contract_id
  JOIN tenants t ON t.tenant_id=c.tenant_id
  JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id`;

export async function myInvoices(req, res) {
  const [rows] = await pool.query(
    `${INVOICE_SELECT} WHERE t.user_id=? AND s.payment_status<>'cancelled' ORDER BY s.period_start DESC, s.invoice_id DESC`,
    [req.user.id]);
  res.json({ data: rows.map((r) => ({ ...r, is_overdue: !!r.is_overdue })) });
}

export async function myInvoice(req, res) {
  const iid = id(req.params.id);
  const [rows] = await pool.query(`${INVOICE_SELECT} WHERE t.user_id=? AND s.invoice_id=?`, [req.user.id, iid]);
  if (!rows.length) throw notFound("Không tìm thấy hóa đơn.");
  const [items] = await pool.query(
    "SELECT invoice_item_id, item_name, unit, quantity, unit_price, amount FROM invoice_items WHERE invoice_id=? ORDER BY invoice_item_id", [iid]);
  const [payments] = await pool.query(
    "SELECT payment_id, paid_at, amount, method, reference_code FROM payments WHERE invoice_id=? ORDER BY paid_at, payment_id", [iid]);
  res.json({ data: { ...rows[0], is_overdue: !!rows[0].is_overdue, items, payments } });
}
