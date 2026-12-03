// Chat giữa chủ trọ và người thuê trong một yêu cầu thuê (client hỏi lại định kỳ - polling).
import pool from "../config/database.js";
import { id } from "../utils/validate.js";
import { badRequest, conflict, notFound } from "../utils/http.js";

async function getAccessibleRequest(userId, requestId) {
  const [rows] = await pool.query(
    `SELECT rr.request_id, rr.status, rr.tenant_user_id, p.owner_id
     FROM rental_requests rr JOIN rooms r ON r.room_id=rr.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE rr.request_id=? AND (rr.tenant_user_id=? OR p.owner_id=?)`, [requestId, userId, userId]);
  if (!rows.length) throw notFound("Không tìm thấy cuộc trò chuyện.");
  return rows[0];
}
const canSend = (rq) => ["pending", "accepted"].includes(rq.status);

export async function listMessages(req, res) {
  const rid = id(req.params.requestId, "yêu cầu");
  const rq = await getAccessibleRequest(req.user.id, rid);
  const after = Math.max(parseInt(req.query.after, 10) || 0, 0);
  const [rows] = await pool.query(
    `SELECT * FROM (
       SELECT m.message_id, m.sender_id, m.body, m.created_at
       FROM messages m WHERE m.request_id=? AND m.message_id>? ORDER BY m.message_id DESC LIMIT 100
     ) t ORDER BY t.message_id`, [rid, after]);
  // Tin của người kia được xem là đã đọc khi mình tải về.
  await pool.query(
    "UPDATE messages SET read_at=NOW() WHERE request_id=? AND sender_id<>? AND read_at IS NULL", [rid, req.user.id]);
  res.json({ data: rows, status: rq.status, canSend: canSend(rq) });
}

export async function sendMessage(req, res) {
  const rid = id(req.params.requestId, "yêu cầu");
  const rq = await getAccessibleRequest(req.user.id, rid);
  if (!canSend(rq)) throw conflict("Yêu cầu này đã kết thúc nên không thể gửi tin nhắn.");
  const body = typeof req.body.body === "string" ? req.body.body.trim() : "";
  if (!body) throw badRequest("Tin nhắn không được để trống.");
  if (body.length > 2000) throw badRequest("Tin nhắn tối đa 2000 ký tự.");
  const [r] = await pool.query("INSERT INTO messages(request_id,sender_id,body) VALUES(?,?,?)", [rid, req.user.id, body]);
  const [rows] = await pool.query("SELECT message_id, sender_id, body, created_at FROM messages WHERE message_id=?", [r.insertId]);
  res.status(201).json({ data: rows[0] });
}

// Số tin chưa đọc (cả hai vai trò) + số yêu cầu đang chờ duyệt (chủ trọ) để hiện huy hiệu trên menu.
export async function unread(req, res) {
  const [[m]] = await pool.query(
    `SELECT COUNT(*) AS n FROM messages m
     JOIN rental_requests rr ON rr.request_id=m.request_id
     JOIN rooms r ON r.room_id=rr.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE m.read_at IS NULL AND m.sender_id<>? AND (rr.tenant_user_id=? OR p.owner_id=?)`,
    [req.user.id, req.user.id, req.user.id]);
  let pending = 0;
  if ((req.user.role || "landlord") === "landlord") {
    const [[p]] = await pool.query(
      `SELECT COUNT(*) AS n FROM rental_requests rr JOIN rooms r ON r.room_id=rr.room_id
       JOIN properties p ON p.property_id=r.property_id WHERE p.owner_id=? AND rr.status='pending'`, [req.user.id]);
    pending = p.n;
  }
  res.json({ data: { unreadMessages: m.n, pendingRequests: pending } });
}
