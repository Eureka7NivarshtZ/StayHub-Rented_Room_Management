import pool from "../config/database.js";
import { notFound } from "./http.js";

export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

// Các hàm dưới đây luôn kiểm tra tài nguyên thuộc về chủ trọ đang đăng nhập.
const lockOf = (alias, lock) => (lock ? ` FOR UPDATE OF ${alias}` : "");

export async function getOwnedProperty(db, ownerId, propertyId, lock = false) {
  const [rows] = await db.query(
    `SELECT p.* FROM properties p WHERE p.property_id=? AND p.owner_id=?${lockOf("p", lock)}`,
    [propertyId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy khu trọ.");
  return rows[0];
}
export async function getOwnedRoom(db, ownerId, roomId, lock = false) {
  const [rows] = await db.query(
    `SELECT r.*, p.property_name, p.ward AS property_ward FROM rooms r JOIN properties p ON p.property_id=r.property_id
     WHERE r.room_id=? AND p.owner_id=?${lockOf("r", lock)}`,
    [roomId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy phòng.");
  return rows[0];
}
export async function getOwnedTenant(db, ownerId, tenantId, lock = false) {
  const [rows] = await db.query(
    `SELECT t.* FROM tenants t WHERE t.tenant_id=? AND t.owner_id=?${lockOf("t", lock)}`,
    [tenantId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy người thuê.");
  return rows[0];
}
export async function getOwnedContract(db, ownerId, contractId, lock = false) {
  const [rows] = await db.query(
    `SELECT c.*, r.room_name, r.property_id, p.property_name
     FROM contracts c JOIN rooms r ON r.room_id=c.room_id
     JOIN properties p ON p.property_id=r.property_id
     WHERE c.contract_id=? AND p.owner_id=?${lockOf("c", lock)}`,
    [contractId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy hợp đồng.");
  return rows[0];
}
export async function getOwnedService(db, ownerId, serviceId, lock = false) {
  const [rows] = await db.query(
    `SELECT s.* FROM services s JOIN properties p ON p.property_id=s.property_id
     WHERE s.service_id=? AND p.owner_id=?${lockOf("s", lock)}`,
    [serviceId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy dịch vụ.");
  return rows[0];
}
export async function getOwnedInvoice(db, ownerId, invoiceId, lock = false) {
  const [rows] = await db.query(
    `SELECT i.* FROM invoices i JOIN contracts c ON c.contract_id=i.contract_id
     JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE i.invoice_id=? AND p.owner_id=?${lockOf("i", lock)}`,
    [invoiceId, ownerId],
  );
  if (!rows.length) throw notFound("Không tìm thấy hóa đơn.");
  return rows[0];
}
