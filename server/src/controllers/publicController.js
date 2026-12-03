import pool from "../config/database.js";
import { DISTRICT, WARDS } from "../config/area.js";
import { id } from "../utils/validate.js";
import { notFound } from "../utils/http.js";

// Phòng hiển thị công khai: đã bật đăng, đang hoạt động, hiện không có hợp đồng giữ chỗ/đang thuê.
const FROM = `
  FROM rooms r
  JOIN properties p ON p.property_id=r.property_id
  JOIN users u ON u.id=p.owner_id
  JOIN v_room_overview o ON o.room_id=r.room_id
  WHERE r.is_listed=1 AND r.operational_status='active' AND o.display_room_status='vacant'
    AND p.district=? AND p.ward IS NOT NULL`;

const CARD = `
  r.room_id, r.room_name, r.floor, r.area, r.listed_rent, r.default_deposit, r.max_occupants,
  p.property_id, p.property_name, p.address, p.ward, p.district,
  (SELECT url FROM room_images ri WHERE ri.room_id=r.room_id ORDER BY ri.sort_order, ri.image_id LIMIT 1) AS cover_url,
  (SELECT COUNT(*) FROM room_images ri WHERE ri.room_id=r.room_id) AS image_count`;

const SORTS = {
  price_asc: "r.listed_rent ASC, r.room_id DESC",
  price_desc: "r.listed_rent DESC, r.room_id DESC",
  area_desc: "r.area DESC, r.room_id DESC",
  newest: "r.room_id DESC",
};

export function areas(_req, res) {
  res.json({ data: { district: DISTRICT, wards: WARDS } });
}

export async function listRooms(req, res) {
  const where = [];
  const args = [DISTRICT];
  const { ward, minPrice, maxPrice, minArea, q, sort } = req.query;
  if (ward && WARDS.includes(ward)) { where.push("p.ward=?"); args.push(ward); }
  if (minPrice !== undefined && minPrice !== "" && Number.isFinite(Number(minPrice))) { where.push("r.listed_rent>=?"); args.push(Number(minPrice)); }
  if (maxPrice !== undefined && maxPrice !== "" && Number.isFinite(Number(maxPrice))) { where.push("r.listed_rent<=?"); args.push(Number(maxPrice)); }
  if (minArea !== undefined && minArea !== "" && Number.isFinite(Number(minArea))) { where.push("r.area>=?"); args.push(Number(minArea)); }
  if (q && String(q).trim()) {
    const k = `%${String(q).trim()}%`;
    where.push("(p.property_name LIKE ? OR p.address LIKE ? OR r.room_name LIKE ?)");
    args.push(k, k, k);
  }
  const extra = where.length ? ` AND ${where.join(" AND ")}` : "";
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize, 10) || 12, 1), 48);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${FROM}${extra}`, args);
  const [rows] = await pool.query(
    `SELECT ${CARD} ${FROM}${extra} ORDER BY ${SORTS[sort] || SORTS.newest} LIMIT ? OFFSET ?`,
    [...args, pageSize, (page - 1) * pageSize],
  );
  res.json({ data: rows, total, page, pageSize });
}

export async function getRoom(req, res) {
  const rid = id(req.params.id, "phòng");
  const [rows] = await pool.query(
    `SELECT ${CARD}, r.note, u.full_name AS landlord_name ${FROM} AND r.room_id=?`,
    [DISTRICT, rid],
  );
  if (!rows.length) throw notFound("Phòng không còn được đăng hoặc đã có người thuê.");
  const room = rows[0];
  const [imgs] = await pool.query(
    "SELECT url FROM room_images WHERE room_id=? ORDER BY sort_order, image_id", [rid]);
  const [services] = await pool.query(
    "SELECT service_name, unit, unit_price, calc_type FROM services WHERE property_id=? AND is_active=1 ORDER BY service_name",
    [room.property_id]);
  res.json({ data: { ...room, images: imgs.map((i) => i.url), services } });
}
