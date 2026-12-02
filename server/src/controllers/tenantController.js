import pool from "../config/database.js";
import { getOwnedTenant } from "../utils/db.js";
import { id, requiredStr, optStr, dateStr, email, phone } from "../utils/validate.js";
import { conflict } from "../utils/http.js";

const SELECT = `
  SELECT t.tenant_id, t.full_name, t.phone, t.email, t.id_number, t.date_of_birth,
         t.permanent_address, t.note, t.created_at,
         (SELECT CONCAT(p.property_name,' - ',r.room_name)
            FROM contracts c JOIN rooms r ON r.room_id=c.room_id
            JOIN properties p ON p.property_id=r.property_id
           WHERE c.tenant_id=t.tenant_id AND c.status IN ('holding','active')
           ORDER BY c.start_date DESC LIMIT 1) AS current_room
  FROM tenants t`;

function body(b) {
  return {
    name: requiredStr(b.fullName, "họ tên", 150),
    phone: phone(b.phone),
    email: email(b.email),
    idNumber: optStr(b.idNumber, "CCCD/CMND", 30),
    dob: dateStr(b.dateOfBirth, "Ngày sinh", { required: false }),
    address: optStr(b.permanentAddress, "Địa chỉ thường trú", 300),
    note: optStr(b.note, "Ghi chú", 500),
  };
}

export async function list(req, res) {
  const where = ["t.owner_id=?"];
  const args = [req.user.id];
  if (req.query.q) {
    const k = `%${String(req.query.q).trim()}%`;
    where.push("(t.full_name LIKE ? OR t.phone LIKE ? OR t.id_number LIKE ?)");
    args.push(k, k, k);
  }
  const [rows] = await pool.query(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY t.full_name`, args);
  res.json({ data: rows });
}

async function fetchOne(ownerId, tid) {
  const [rows] = await pool.query(`${SELECT} WHERE t.owner_id=? AND t.tenant_id=?`, [ownerId, tid]);
  return rows[0];
}

export async function create(req, res) {
  const v = body(req.body);
  const [r] = await pool.query(
    `INSERT INTO tenants(owner_id,full_name,phone,email,id_number,date_of_birth,permanent_address,note)
     VALUES(?,?,?,?,?,?,?,?)`,
    [req.user.id, v.name, v.phone, v.email, v.idNumber, v.dob, v.address, v.note],
  );
  res.status(201).json({ message: "Đã thêm người thuê.", data: await fetchOne(req.user.id, r.insertId) });
}

export async function update(req, res) {
  const tid = id(req.params.id);
  await getOwnedTenant(pool, req.user.id, tid);
  const v = body(req.body);
  await pool.query(
    `UPDATE tenants SET full_name=?, phone=?, email=?, id_number=?, date_of_birth=?,
       permanent_address=?, note=? WHERE tenant_id=?`,
    [v.name, v.phone, v.email, v.idNumber, v.dob, v.address, v.note, tid],
  );
  res.json({ message: "Đã cập nhật người thuê.", data: await fetchOne(req.user.id, tid) });
}

export async function remove(req, res) {
  const tid = id(req.params.id);
  await getOwnedTenant(pool, req.user.id, tid);
  const [c] = await pool.query("SELECT 1 FROM contracts WHERE tenant_id=? LIMIT 1", [tid]);
  if (c.length) throw conflict("Người thuê đã có hợp đồng nên không thể xóa (cần giữ lịch sử).");
  await pool.query("DELETE FROM tenants WHERE tenant_id=?", [tid]);
  res.json({ message: "Đã xóa người thuê." });
}
