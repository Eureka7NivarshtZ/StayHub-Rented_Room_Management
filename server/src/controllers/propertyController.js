import pool from "../config/database.js";
import { DISTRICT, WARDS } from "../config/area.js";
import { getOwnedProperty } from "../utils/db.js";
import { id, requiredStr, optStr, oneOf } from "../utils/validate.js";
import { conflict } from "../utils/http.js";

function body(b) {
  const ward = b.ward ? oneOf(b.ward, WARDS, "Phường", null) : null;
  return {
    name: requiredStr(b.propertyName, "tên khu trọ", 150),
    address: optStr(b.address, "Địa chỉ", 300),
    description: optStr(b.description, "Mô tả", 500),
    ward,
  };
}

export async function list(req, res) {
  const [rows] = await pool.query(
    `SELECT p.property_id, p.property_name, p.address, p.description, p.district, p.ward, p.created_at,
            COUNT(r.room_id) AS room_count
     FROM properties p LEFT JOIN rooms r ON r.property_id=p.property_id
     WHERE p.owner_id=? GROUP BY p.property_id ORDER BY p.property_name`,
    [req.user.id],
  );
  res.json({ data: rows });
}

export async function create(req, res) {
  const v = body(req.body);
  const [r] = await pool.query(
    "INSERT INTO properties(owner_id,property_name,address,description,district,ward) VALUES(?,?,?,?,?,?)",
    [req.user.id, v.name, v.address, v.description, DISTRICT, v.ward],
  );
  res.status(201).json({ message: "Đã thêm khu trọ.", data: await getOwnedProperty(pool, req.user.id, r.insertId) });
}

export async function update(req, res) {
  const pid = id(req.params.id);
  await getOwnedProperty(pool, req.user.id, pid);
  const v = body(req.body);
  if (!v.ward) {
    const [l] = await pool.query("SELECT 1 FROM rooms WHERE property_id=? AND is_listed=1 LIMIT 1", [pid]);
    if (l.length) throw conflict("Khu trọ đang có phòng đăng công khai nên bắt buộc phải có phường.");
  }
  await pool.query(
    "UPDATE properties SET property_name=?, address=?, description=?, district=?, ward=? WHERE property_id=?",
    [v.name, v.address, v.description, DISTRICT, v.ward, pid],
  );
  res.json({ message: "Đã cập nhật khu trọ.", data: await getOwnedProperty(pool, req.user.id, pid) });
}

export async function remove(req, res) {
  const pid = id(req.params.id);
  await getOwnedProperty(pool, req.user.id, pid);
  const [[{ n }]] = await pool.query("SELECT COUNT(*) n FROM rooms WHERE property_id=?", [pid]);
  const [[{ s }]] = await pool.query("SELECT COUNT(*) s FROM services WHERE property_id=?", [pid]);
  if (n > 0 || s > 0)
    throw conflict("Khu trọ còn phòng/dịch vụ nên không thể xóa.");
  await pool.query("DELETE FROM properties WHERE property_id=?", [pid]);
  res.json({ message: "Đã xóa khu trọ." });
}
