import pool from "../config/database.js";
import { withTransaction, getOwnedContract, getOwnedRoom, getOwnedTenant } from "../utils/db.js";
import { id, num, dateStr, oneOf, optStr } from "../utils/validate.js";
import { badRequest, conflict } from "../utils/http.js";
import { today } from "../utils/dates.js";

const SELECT = `
  SELECT c.contract_id, c.room_id, r.room_name, r.property_id, p.property_name,
         c.tenant_id, t.full_name AS tenant_name, t.phone AS tenant_phone,
         c.contract_created_date, c.start_date, c.end_date, c.terminated_on,
         c.rent_amount, c.deposit_amount, c.billing_cycle_months, c.status, c.note,
         CASE
           WHEN c.status='active' AND c.end_date IS NOT NULL AND c.end_date < CURRENT_DATE() THEN 'expired'
           WHEN c.status='active' AND c.end_date IS NOT NULL
                AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY) THEN 'expiring'
           ELSE c.status END AS display_status,
         COALESCE(d.debt,0) AS outstanding_debt
  FROM contracts c
  JOIN rooms r ON r.room_id=c.room_id
  JOIN properties p ON p.property_id=r.property_id
  JOIN tenants t ON t.tenant_id=c.tenant_id
  LEFT JOIN (SELECT contract_id, SUM(balance) debt FROM v_invoice_summary
             WHERE payment_status IN ('unpaid','partially_paid') GROUP BY contract_id) d
         ON d.contract_id=c.contract_id`;

async function fetchOne(ownerId, cid) {
  const [rows] = await pool.query(`${SELECT} WHERE p.owner_id=? AND c.contract_id=?`, [ownerId, cid]);
  return rows[0];
}

// Không cho 2 hợp đồng holding/active chồng thời gian trên cùng một phòng.
async function assertNoOverlap(conn, roomId, start, end, excludeId = 0) {
  const [rows] = await conn.query(
    `SELECT contract_id FROM contracts
     WHERE room_id=? AND status IN ('holding','active') AND contract_id<>?
       AND start_date <= COALESCE(?, '9999-12-31') AND COALESCE(end_date,'9999-12-31') >= ? LIMIT 1`,
    [roomId, excludeId, end, start],
  );
  if (rows.length) throw conflict("Phòng đã có hợp đồng (giữ chỗ/đang thuê) trùng thời gian.");
}

function fields(b) {
  const start = dateStr(b.startDate, "ngày bắt đầu");
  const end = dateStr(b.endDate, "ngày kết thúc", { required: false });
  if (end && end < start) throw badRequest("Ngày kết thúc phải sau ngày bắt đầu.");
  return {
    start,
    end,
    created: dateStr(b.contractCreatedDate, "ngày lập", { required: false }) || today(),
    rent: num(b.rentAmount, "tiền thuê"),
    deposit: num(b.depositAmount, "tiền cọc", { def: 0 }),
    cycle: num(b.billingCycleMonths, "chu kỳ thu", { def: 1, min: 1, max: 12 }),
    note: optStr(b.note, "Ghi chú", 500),
  };
}

export async function list(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  const { status, propertyId, roomId, tenantId } = req.query;
  if (status === "expiring" || status === "expired") {
    where.push("(CASE WHEN c.status='active' AND c.end_date < CURRENT_DATE() THEN 'expired' WHEN c.status='active' AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY) THEN 'expiring' END)=?");
    args.push(status);
  } else if (status) { where.push("c.status=?"); args.push(String(status)); }
  if (propertyId) { where.push("r.property_id=?"); args.push(id(propertyId)); }
  if (roomId) { where.push("c.room_id=?"); args.push(id(roomId)); }
  if (tenantId) { where.push("c.tenant_id=?"); args.push(id(tenantId)); }
  const [rows] = await pool.query(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY c.start_date DESC, c.contract_id DESC`, args);
  res.json({ data: rows });
}

export async function getOne(req, res) {
  const c = await getOwnedContract(pool, req.user.id, id(req.params.id));
  res.json({ data: await fetchOne(req.user.id, c.contract_id) });
}

export async function create(req, res) {
  const roomId = id(req.body.roomId, "phòng");
  const tenantId = id(req.body.tenantId, "người thuê");
  const v = fields(req.body);
  const status = oneOf(req.body.status, ["holding", "active"], "Trạng thái hợp đồng", "active");
  const cid = await withTransaction(async (conn) => {
    const room = await getOwnedRoom(conn, req.user.id, roomId, true);
    await getOwnedTenant(conn, req.user.id, tenantId);
    if (room.operational_status !== "active")
      throw conflict("Phòng đang bảo trì/ngưng dùng, không thể lập hợp đồng.");
    await assertNoOverlap(conn, roomId, v.start, v.end);
    const [r] = await conn.query(
      `INSERT INTO contracts(room_id,tenant_id,contract_created_date,start_date,end_date,rent_amount,
         deposit_amount,billing_cycle_months,status,note) VALUES(?,?,?,?,?,?,?,?,?,?)`,
      [roomId, tenantId, v.created, v.start, v.end, v.rent, v.deposit, v.cycle, status, v.note],
    );
    return r.insertId;
  });
  res.status(201).json({ message: "Đã lập hợp đồng.", data: await fetchOne(req.user.id, cid) });
}

export async function update(req, res) {
  const cid = id(req.params.id);
  const v = fields(req.body);
  await withTransaction(async (conn) => {
    const c = await getOwnedContract(conn, req.user.id, cid, true);
    if (!["holding", "active"].includes(c.status))
      throw conflict("Chỉ sửa được hợp đồng đang giữ chỗ/đang thuê.");
    await assertNoOverlap(conn, c.room_id, v.start, v.end, cid);
    await conn.query(
      `UPDATE contracts SET start_date=?, end_date=?, rent_amount=?, deposit_amount=?,
         billing_cycle_months=?, note=? WHERE contract_id=?`,
      [v.start, v.end, v.rent, v.deposit, v.cycle, v.note, cid],
    );
  });
  res.json({ message: "Đã cập nhật hợp đồng.", data: await fetchOne(req.user.id, cid) });
}

export async function activate(req, res) {
  const cid = id(req.params.id);
  await withTransaction(async (conn) => {
    const c = await getOwnedContract(conn, req.user.id, cid, true);
    if (c.status !== "holding") throw conflict("Chỉ kích hoạt được hợp đồng đang giữ chỗ.");
    await conn.query("UPDATE contracts SET status='active' WHERE contract_id=?", [cid]);
  });
  res.json({ message: "Hợp đồng đã chuyển sang đang thuê.", data: await fetchOne(req.user.id, cid) });
}

export async function terminate(req, res) {
  const cid = id(req.params.id);
  await withTransaction(async (conn) => {
    const c = await getOwnedContract(conn, req.user.id, cid, true);
    if (c.status !== "active") throw conflict("Chỉ kết thúc được hợp đồng đang thuê.");
    const on = dateStr(req.body?.terminationDate, "ngày kết thúc", { required: false }) || today();
    if (on < c.start_date) throw badRequest("Ngày kết thúc không được trước ngày bắt đầu hợp đồng.");
    await conn.query(
      "UPDATE contracts SET status='ended', terminated_on=?, end_date=? WHERE contract_id=?",
      [on, on, cid],
    );
  });
  res.json({ message: "Đã kết thúc hợp đồng.", data: await fetchOne(req.user.id, cid) });
}

export async function cancel(req, res) {
  const cid = id(req.params.id);
  await withTransaction(async (conn) => {
    const c = await getOwnedContract(conn, req.user.id, cid, true);
    if (c.status !== "holding") throw conflict("Chỉ hủy được hợp đồng đang giữ chỗ (hợp đồng đang thuê hãy dùng 'kết thúc').");
    const [inv] = await conn.query("SELECT 1 FROM invoices WHERE contract_id=? LIMIT 1", [cid]);
    if (inv.length) throw conflict("Hợp đồng đã có hóa đơn nên không thể hủy.");
    await conn.query("UPDATE contracts SET status='cancelled' WHERE contract_id=?", [cid]);
  });
  res.json({ message: "Đã hủy hợp đồng.", data: await fetchOne(req.user.id, cid) });
}
