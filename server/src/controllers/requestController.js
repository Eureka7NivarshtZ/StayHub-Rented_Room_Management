// API dành cho chủ trọ: xem và duyệt yêu cầu thuê.
import pool from "../config/database.js";
import { withTransaction } from "../utils/db.js";
import { id, oneOf } from "../utils/validate.js";
import { conflict, notFound } from "../utils/http.js";

const SELECT = `
  SELECT rr.request_id, rr.room_id, rr.message, rr.desired_move_in, rr.status, rr.created_at, rr.responded_at,
         r.room_name, p.property_name, rr.tenant_user_id, tu.full_name AS tenant_name,
         tu.phone AS tenant_phone, tu.email AS tenant_email,
         (SELECT COUNT(*) FROM messages m WHERE m.request_id=rr.request_id AND m.read_at IS NULL
            AND m.sender_id=rr.tenant_user_id) AS unread_count,
         (SELECT m.body FROM messages m WHERE m.request_id=rr.request_id ORDER BY m.message_id DESC LIMIT 1) AS last_message
  FROM rental_requests rr
  JOIN rooms r ON r.room_id=rr.room_id
  JOIN properties p ON p.property_id=r.property_id
  JOIN users tu ON tu.id=rr.tenant_user_id`;

async function one(ownerId, requestId) {
  const [rows] = await pool.query(`${SELECT} WHERE p.owner_id=? AND rr.request_id=?`, [ownerId, requestId]);
  return rows[0];
}

export async function list(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  if (req.query.status) {
    where.push("rr.status=?");
    args.push(oneOf(req.query.status, ["pending", "accepted", "rejected", "cancelled"], "Trạng thái"));
  }
  const [rows] = await pool.query(
    `${SELECT} WHERE ${where.join(" AND ")}
     ORDER BY (rr.status='pending') DESC,
       GREATEST(rr.updated_at, COALESCE((SELECT MAX(m.created_at) FROM messages m WHERE m.request_id=rr.request_id), rr.updated_at)) DESC`,
    args);
  res.json({ data: rows });
}

async function decide(req, res, next, status) {
  const rid = id(req.params.id);
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT rr.request_id, rr.status, rr.tenant_user_id
       FROM rental_requests rr JOIN rooms r ON r.room_id=rr.room_id JOIN properties p ON p.property_id=r.property_id
       WHERE rr.request_id=? AND p.owner_id=? FOR UPDATE OF rr`, [rid, req.user.id]);
    if (!rows.length) throw notFound("Không tìm thấy yêu cầu.");
    if (rows[0].status !== "pending") throw conflict("Yêu cầu này đã được xử lý.");
    await conn.query("UPDATE rental_requests SET status=?, responded_at=NOW() WHERE request_id=?", [status, rid]);
    if (status === "accepted") {
      // Tạo (hoặc dùng lại) hồ sơ người thuê của chủ trọ gắn với tài khoản này để lập hợp đồng sau đó.
      const tuid = rows[0].tenant_user_id;
      const [t] = await conn.query("SELECT tenant_id FROM tenants WHERE owner_id=? AND user_id=? LIMIT 1", [req.user.id, tuid]);
      if (!t.length) {
        const [[u]] = await conn.query("SELECT full_name, phone, email FROM users WHERE id=?", [tuid]);
        await conn.query(
          "INSERT INTO tenants(owner_id,user_id,full_name,phone,email) VALUES(?,?,?,?,?)",
          [req.user.id, tuid, u.full_name, u.phone, u.email]);
      }
      await conn.query("INSERT INTO messages(request_id,sender_id,body) VALUES(?,?,?)",
        [rid, req.user.id, "Mình đã chấp nhận yêu cầu thuê của bạn. Hãy nhắn để hẹn lịch xem phòng nhé!"]);
    } else {
      await conn.query("INSERT INTO messages(request_id,sender_id,body) VALUES(?,?,?)",
        [rid, req.user.id, "Rất tiếc, mình chưa thể nhận yêu cầu thuê này. Cảm ơn bạn đã quan tâm!"]);
    }
  });
  res.json({
    message: status === "accepted" ? "Đã chấp nhận. Người thuê đã được thêm vào danh sách để lập hợp đồng." : "Đã từ chối yêu cầu.",
    data: await one(req.user.id, rid),
  });
}
export const accept = (req, res, next) => decide(req, res, next, "accepted");
export const reject = (req, res, next) => decide(req, res, next, "rejected");
