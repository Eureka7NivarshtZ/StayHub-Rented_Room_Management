import pool from "../config/database.js";
import { getOwnedProperty, getOwnedRoom } from "../utils/db.js";
import { id, requiredStr, optStr, num, oneOf } from "../utils/validate.js";
import { conflict } from "../utils/http.js";

const OP = ["active", "maintenance", "inactive"];
const SELECT = `
  SELECT o.room_id, o.property_id, p.property_name, o.room_name, r.floor, r.area,
         r.max_occupants, r.note, o.listed_rent, o.default_deposit, o.operational_status,
         o.display_room_status, o.contract_id, o.tenant_id, t.full_name AS tenant_name,
         t.phone AS tenant_phone, o.start_date, o.end_date, o.rent_amount,
         o.contract_status, o.outstanding_debt
  FROM v_room_overview o
  JOIN rooms r ON r.room_id=o.room_id
  JOIN properties p ON p.property_id=o.property_id
  LEFT JOIN tenants t ON t.tenant_id=o.tenant_id`;

async function fetchOne(ownerId, roomId) {
  const [rows] = await pool.query(`${SELECT} WHERE p.owner_id=? AND o.room_id=?`, [ownerId, roomId]);
  return rows[0];
}

function body(b) {
  return {
    name: requiredStr(b.roomName, "tên phòng", 50),
    floor: num(b.floor, "Tầng", { required: false, min: -5, max: 200 }),
    area: num(b.area, "Diện tích", { required: false, max: 9999 }),
    rent: num(b.listedRent, "giá thuê", { def: 0 }),
    deposit: num(b.defaultDeposit, "tiền cọc", { def: 0 }),
    max: num(b.maxOccupants, "Số người tối đa", { required: false, max: 100 }),
    status: oneOf(b.operationalStatus, OP, "Trạng thái phòng", "active"),
    note: optStr(b.note, "Ghi chú", 500),
  };
}

export async function list(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  const { propertyId, status, q } = req.query;
  if (propertyId) { where.push("o.property_id=?"); args.push(id(propertyId)); }
  if (status) { where.push("o.display_room_status=?"); args.push(String(status)); }
  if (q) { where.push("o.room_name LIKE ?"); args.push(`%${String(q).trim()}%`); }
  const [rows] = await pool.query(
    `${SELECT} WHERE ${where.join(" AND ")} ORDER BY p.property_name, r.floor, o.room_name`,
    args,
  );
  res.json({ data: rows });
}

export async function create(req, res) {
  const propertyId = id(req.body.propertyId, "khu trọ");
  await getOwnedProperty(pool, req.user.id, propertyId);
  const v = body(req.body);
  const [r] = await pool.query(
    `INSERT INTO rooms(property_id,room_name,floor,area,listed_rent,default_deposit,max_occupants,operational_status,note)
     VALUES(?,?,?,?,?,?,?,?,?)`,
    [propertyId, v.name, v.floor, v.area, v.rent, v.deposit, v.max, v.status, v.note],
  );
  res.status(201).json({ message: "Đã thêm phòng.", data: await fetchOne(req.user.id, r.insertId) });
}

export async function update(req, res) {
  const rid = id(req.params.id);
  await getOwnedRoom(pool, req.user.id, rid);
  const v = body(req.body);
  if (v.status !== "active") {
    const [c] = await pool.query(
      "SELECT 1 FROM contracts WHERE room_id=? AND status IN ('holding','active') LIMIT 1",
      [rid],
    );
    if (c.length)
      throw conflict("Phòng đang có hợp đồng, hãy kết thúc/hủy hợp đồng trước khi chuyển sang bảo trì/ngưng dùng.");
  }
  await pool.query(
    `UPDATE rooms SET room_name=?, floor=?, area=?, listed_rent=?, default_deposit=?,
       max_occupants=?, operational_status=?, note=? WHERE room_id=?`,
    [v.name, v.floor, v.area, v.rent, v.deposit, v.max, v.status, v.note, rid],
  );
  res.json({ message: "Đã cập nhật phòng.", data: await fetchOne(req.user.id, rid) });
}

export async function remove(req, res) {
  const rid = id(req.params.id);
  await getOwnedRoom(pool, req.user.id, rid);
  const [c] = await pool.query("SELECT 1 FROM contracts WHERE room_id=? LIMIT 1", [rid]);
  const [u] = await pool.query("SELECT 1 FROM utility_readings WHERE room_id=? LIMIT 1", [rid]);
  if (c.length || u.length)
    throw conflict("Phòng đã phát sinh hợp đồng/chỉ số nên không thể xóa. Hãy chuyển sang 'ngưng dùng'.");
  await pool.query("DELETE FROM rooms WHERE room_id=?", [rid]);
  res.json({ message: "Đã xóa phòng." });
}
