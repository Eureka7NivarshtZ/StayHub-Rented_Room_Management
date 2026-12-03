import pool from "../config/database.js";
import { getOwnedProperty, getOwnedRoom, withTransaction } from "../utils/db.js";
import { id, requiredStr, optStr, num, oneOf } from "../utils/validate.js";
import { badRequest, conflict } from "../utils/http.js";

const OP = ["active", "maintenance", "inactive"];
const MAX_IMAGES = 8;
const IMAGE_URL = /^https:\/\/res\.cloudinary\.com\/\S+$/;

const SELECT = `
  SELECT o.room_id, o.property_id, p.property_name, o.room_name, r.floor, r.area,
         r.max_occupants, r.note, r.is_listed, o.listed_rent, o.default_deposit, o.operational_status,
         o.display_room_status, o.contract_id, o.tenant_id, t.full_name AS tenant_name,
         t.phone AS tenant_phone, o.start_date, o.end_date, o.rent_amount,
         o.contract_status, o.outstanding_debt
  FROM v_room_overview o
  JOIN rooms r ON r.room_id=o.room_id
  JOIN properties p ON p.property_id=o.property_id
  LEFT JOIN tenants t ON t.tenant_id=o.tenant_id`;

async function withImages(rows) {
  if (!rows.length) return rows;
  const [imgs] = await pool.query(
    "SELECT room_id, url FROM room_images WHERE room_id IN (?) ORDER BY sort_order, image_id",
    [rows.map((r) => r.room_id)],
  );
  return rows.map((r) => ({
    ...r,
    is_listed: !!r.is_listed,
    images: imgs.filter((i) => i.room_id === r.room_id).map((i) => i.url),
  }));
}

async function fetchOne(ownerId, roomId) {
  const [rows] = await pool.query(`${SELECT} WHERE p.owner_id=? AND o.room_id=?`, [ownerId, roomId]);
  return (await withImages(rows))[0];
}

function imageList(v) {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > MAX_IMAGES)
    throw badRequest(`Tối đa ${MAX_IMAGES} ảnh cho mỗi phòng.`);
  for (const u of v)
    if (typeof u !== "string" || u.length > 500 || !IMAGE_URL.test(u))
      throw badRequest("Link ảnh không hợp lệ (chỉ nhận ảnh tải lên qua hệ thống).");
  return v;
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
    listed: b.isListed ? 1 : 0,
    images: imageList(b.imageUrls),
  };
}

// Phòng đăng công khai phải đủ thông tin để người thuê tìm thấy.
function assertListable(v, ward, imageCount) {
  if (!v.listed) return;
  if (!ward) throw badRequest("Hãy chọn phường cho khu trọ (mục Khu trọ) trước khi đăng công khai.");
  if (v.status !== "active") throw badRequest("Phòng bảo trì/ngưng dùng không thể đăng công khai.");
  if (!(v.rent > 0)) throw badRequest("Cần nhập giá thuê lớn hơn 0 để đăng công khai.");
  if (imageCount < 1) throw badRequest("Cần ít nhất 1 ảnh để đăng công khai.");
}

async function saveImages(conn, roomId, urls) {
  await conn.query("DELETE FROM room_images WHERE room_id=?", [roomId]);
  if (urls.length)
    await conn.query("INSERT INTO room_images(room_id,url,sort_order) VALUES ?", [
      urls.map((u, i) => [roomId, u, i]),
    ]);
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
  res.json({ data: await withImages(rows) });
}

export async function create(req, res) {
  const propertyId = id(req.body.propertyId, "khu trọ");
  const property = await getOwnedProperty(pool, req.user.id, propertyId);
  const v = body(req.body);
  assertListable(v, property.ward, v.images?.length || 0);
  const roomId = await withTransaction(async (conn) => {
    const [r] = await conn.query(
      `INSERT INTO rooms(property_id,room_name,floor,area,listed_rent,default_deposit,max_occupants,operational_status,is_listed,note)
       VALUES(?,?,?,?,?,?,?,?,?,?)`,
      [propertyId, v.name, v.floor, v.area, v.rent, v.deposit, v.max, v.status, v.listed, v.note],
    );
    if (v.images?.length) await saveImages(conn, r.insertId, v.images);
    return r.insertId;
  });
  res.status(201).json({ message: "Đã thêm phòng.", data: await fetchOne(req.user.id, roomId) });
}

export async function update(req, res) {
  const rid = id(req.params.id);
  const room = await getOwnedRoom(pool, req.user.id, rid);
  const v = body(req.body);
  if (v.status !== "active") {
    const [c] = await pool.query(
      "SELECT 1 FROM contracts WHERE room_id=? AND status IN ('holding','active') LIMIT 1",
      [rid],
    );
    if (c.length)
      throw conflict("Phòng đang có hợp đồng, hãy kết thúc/hủy hợp đồng trước khi chuyển sang bảo trì/ngưng dùng.");
  }
  let imageCount = v.images?.length;
  if (imageCount === undefined) {
    const [[{ n }]] = await pool.query("SELECT COUNT(*) n FROM room_images WHERE room_id=?", [rid]);
    imageCount = n;
  }
  assertListable(v, room.property_ward, imageCount);
  await withTransaction(async (conn) => {
    await conn.query(
      `UPDATE rooms SET room_name=?, floor=?, area=?, listed_rent=?, default_deposit=?,
         max_occupants=?, operational_status=?, is_listed=?, note=? WHERE room_id=?`,
      [v.name, v.floor, v.area, v.rent, v.deposit, v.max, v.status, v.listed, v.note, rid],
    );
    if (v.images !== undefined) await saveImages(conn, rid, v.images);
  });
  res.json({ message: "Đã cập nhật phòng.", data: await fetchOne(req.user.id, rid) });
}

export async function remove(req, res) {
  const rid = id(req.params.id);
  await getOwnedRoom(pool, req.user.id, rid);
  const [c] = await pool.query("SELECT 1 FROM contracts WHERE room_id=? LIMIT 1", [rid]);
  const [u] = await pool.query("SELECT 1 FROM utility_readings WHERE room_id=? LIMIT 1", [rid]);
  const [q] = await pool.query("SELECT 1 FROM rental_requests WHERE room_id=? LIMIT 1", [rid]);
  if (c.length || u.length || q.length)
    throw conflict("Phòng đã phát sinh hợp đồng/chỉ số/yêu cầu thuê nên không thể xóa. Hãy chuyển sang 'ngưng dùng'.");
  await pool.query("DELETE FROM rooms WHERE room_id=?", [rid]);
  res.json({ message: "Đã xóa phòng." });
}
