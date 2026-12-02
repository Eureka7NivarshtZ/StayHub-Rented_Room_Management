import pool from "../config/database.js";
import { getOwnedProperty, getOwnedRoom, getOwnedService } from "../utils/db.js";
import { id, requiredStr, optStr, num, oneOf, dateStr } from "../utils/validate.js";
import { badRequest, conflict } from "../utils/http.js";

/* ---------- Dịch vụ ---------- */
const SERVICE_SELECT = `
  SELECT s.service_id, s.property_id, p.property_name, s.service_name, s.unit,
         s.unit_price, s.calc_type, s.is_active
  FROM services s JOIN properties p ON p.property_id=s.property_id`;

function serviceBody(b) {
  return {
    name: requiredStr(b.serviceName, "tên dịch vụ", 100),
    unit: requiredStr(b.unit, "đơn vị", 30),
    price: num(b.unitPrice, "đơn giá"),
    type: oneOf(b.calcType, ["metered", "fixed"], "Cách tính", "metered"),
    active: b.isActive === false || b.isActive === 0 ? 0 : 1,
  };
}

export async function listServices(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  if (req.query.propertyId) { where.push("s.property_id=?"); args.push(id(req.query.propertyId)); }
  const [rows] = await pool.query(`${SERVICE_SELECT} WHERE ${where.join(" AND ")} ORDER BY p.property_name, s.service_name`, args);
  res.json({ data: rows });
}
async function serviceOne(ownerId, sid) {
  const [rows] = await pool.query(`${SERVICE_SELECT} WHERE p.owner_id=? AND s.service_id=?`, [ownerId, sid]);
  return rows[0];
}
export async function createService(req, res) {
  const pid = id(req.body.propertyId, "khu trọ");
  await getOwnedProperty(pool, req.user.id, pid);
  const v = serviceBody(req.body);
  const [r] = await pool.query(
    "INSERT INTO services(property_id,service_name,unit,unit_price,calc_type,is_active) VALUES(?,?,?,?,?,?)",
    [pid, v.name, v.unit, v.price, v.type, v.active],
  );
  res.status(201).json({ message: "Đã thêm dịch vụ.", data: await serviceOne(req.user.id, r.insertId) });
}
export async function updateService(req, res) {
  const sid = id(req.params.id);
  await getOwnedService(pool, req.user.id, sid);
  const v = serviceBody(req.body);
  await pool.query(
    "UPDATE services SET service_name=?, unit=?, unit_price=?, calc_type=?, is_active=? WHERE service_id=?",
    [v.name, v.unit, v.price, v.type, v.active, sid],
  );
  res.json({ message: "Đã cập nhật dịch vụ. Hóa đơn cũ giữ nguyên đơn giá đã chốt.", data: await serviceOne(req.user.id, sid) });
}
export async function removeService(req, res) {
  const sid = id(req.params.id);
  await getOwnedService(pool, req.user.id, sid);
  const [u] = await pool.query(
    "SELECT 1 FROM utility_readings WHERE service_id=? UNION SELECT 1 FROM invoice_items WHERE service_id=? LIMIT 1",
    [sid, sid],
  );
  if (u.length) throw conflict("Dịch vụ đã được sử dụng nên không thể xóa. Hãy tắt 'đang áp dụng'.");
  await pool.query("DELETE FROM services WHERE service_id=?", [sid]);
  res.json({ message: "Đã xóa dịch vụ." });
}

/* ---------- Chỉ số điện nước ---------- */
const READING_SELECT = `
  SELECT ur.reading_id, ur.room_id, r.room_name, r.property_id, p.property_name,
         ur.service_id, s.service_name, s.unit, s.unit_price,
         ur.period_start, ur.period_end, ur.previous_reading, ur.current_reading,
         ur.consumption, ROUND(ur.consumption * s.unit_price, 2) AS estimated_amount, ur.note,
         EXISTS(SELECT 1 FROM invoice_items ii JOIN invoices i ON i.invoice_id=ii.invoice_id
                WHERE ii.reading_id=ur.reading_id AND i.status<>'cancelled') AS is_invoiced
  FROM utility_readings ur
  JOIN rooms r ON r.room_id=ur.room_id
  JOIN properties p ON p.property_id=r.property_id
  JOIN services s ON s.service_id=ur.service_id`;

async function lastReading(db, roomId, serviceId, beforeDate) {
  const [rows] = await db.query(
    `SELECT current_reading FROM utility_readings
     WHERE room_id=? AND service_id=? AND period_end < ? ORDER BY period_end DESC LIMIT 1`,
    [roomId, serviceId, beforeDate],
  );
  return rows.length ? rows[0].current_reading : 0;
}

export async function listReadings(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  const { propertyId, roomId, serviceId, month } = req.query;
  if (propertyId) { where.push("r.property_id=?"); args.push(id(propertyId)); }
  if (roomId) { where.push("ur.room_id=?"); args.push(id(roomId)); }
  if (serviceId) { where.push("ur.service_id=?"); args.push(id(serviceId)); }
  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest("Tháng không hợp lệ (YYYY-MM).");
    where.push("DATE_FORMAT(ur.period_start,'%Y-%m')=?"); args.push(month);
  }
  const [rows] = await pool.query(
    `${READING_SELECT} WHERE ${where.join(" AND ")} ORDER BY ur.period_start DESC, r.room_name, s.service_name`, args);
  res.json({ data: rows.map((r) => ({ ...r, is_invoiced: !!r.is_invoiced })) });
}

export async function suggestReading(req, res) {
  const room = await getOwnedRoom(pool, req.user.id, id(req.query.roomId, "phòng"));
  const sid = id(req.query.serviceId, "dịch vụ");
  await getOwnedService(pool, req.user.id, sid);
  const before = dateStr(req.query.periodStart, "kỳ bắt đầu");
  res.json({ data: { previousReading: await lastReading(pool, room.room_id, sid, before) } });
}

async function readingBody(req, roomIdOverride) {
  const room = await getOwnedRoom(pool, req.user.id, roomIdOverride ?? id(req.body.roomId, "phòng"));
  const service = await getOwnedService(pool, req.user.id, id(req.body.serviceId, "dịch vụ"));
  if (service.property_id !== room.property_id) throw badRequest("Dịch vụ không thuộc khu trọ của phòng này.");
  if (service.calc_type !== "metered") throw badRequest("Dịch vụ này tính cố định, không cần nhập chỉ số.");
  const start = dateStr(req.body.periodStart, "đầu kỳ");
  const end = dateStr(req.body.periodEnd, "cuối kỳ");
  if (end < start) throw badRequest("Cuối kỳ phải sau đầu kỳ.");
  const cur = num(req.body.currentReading, "chỉ số mới", { max: 1e9 });
  const prev = num(req.body.previousReading, "chỉ số cũ", { required: false, max: 1e9 }) ?? (await lastReading(pool, room.room_id, service.service_id, start));
  if (cur < prev) throw badRequest("Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.");
  return { room, service, start, end, cur, prev, note: optStr(req.body.note, "Ghi chú", 300) };
}

async function readingOne(ownerId, rid) {
  const [rows] = await pool.query(`${READING_SELECT} WHERE p.owner_id=? AND ur.reading_id=?`, [ownerId, rid]);
  return rows[0] && { ...rows[0], is_invoiced: !!rows[0].is_invoiced };
}

export async function createReading(req, res) {
  const v = await readingBody(req);
  try {
    const [r] = await pool.query(
      `INSERT INTO utility_readings(room_id,service_id,period_start,period_end,previous_reading,current_reading,note)
       VALUES(?,?,?,?,?,?,?)`,
      [v.room.room_id, v.service.service_id, v.start, v.end, v.prev, v.cur, v.note],
    );
    res.status(201).json({ message: "Đã lưu chỉ số.", data: await readingOne(req.user.id, r.insertId) });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw conflict("Phòng này đã có chỉ số cho dịch vụ và kỳ này.");
    throw e;
  }
}

export async function updateReading(req, res) {
  const rid = id(req.params.id);
  const cur = await readingOne(req.user.id, rid);
  if (!cur) throw badRequest("Không tìm thấy chỉ số.");
  if (cur.is_invoiced) throw conflict("Chỉ số đã được lập hóa đơn nên không thể sửa.");
  const v = await readingBody(req, cur.room_id);
  try {
    await pool.query(
      `UPDATE utility_readings SET service_id=?, period_start=?, period_end=?, previous_reading=?,
         current_reading=?, note=? WHERE reading_id=?`,
      [v.service.service_id, v.start, v.end, v.prev, v.cur, v.note, rid],
    );
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw conflict("Phòng này đã có chỉ số cho dịch vụ và kỳ này.");
    throw e;
  }
  res.json({ message: "Đã cập nhật chỉ số.", data: await readingOne(req.user.id, rid) });
}

export async function removeReading(req, res) {
  const rid = id(req.params.id);
  const cur = await readingOne(req.user.id, rid);
  if (!cur) throw badRequest("Không tìm thấy chỉ số.");
  const [used] = await pool.query("SELECT 1 FROM invoice_items WHERE reading_id=? LIMIT 1", [rid]);
  if (used.length) throw conflict("Chỉ số đã gắn với hóa đơn nên không thể xóa.");
  await pool.query("DELETE FROM utility_readings WHERE reading_id=?", [rid]);
  res.json({ message: "Đã xóa chỉ số." });
}
