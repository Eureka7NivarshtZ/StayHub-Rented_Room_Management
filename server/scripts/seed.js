// Chạy: npm run db:seed → tạo tài khoản demo + dữ liệu mẫu (chạy lại nhiều lần vẫn an toàn)
import "dotenv/config";
import bcrypt from "bcrypt";
import pool from "../src/config/database.js";
import { today, addDays } from "../src/utils/dates.js";
import { DISTRICT } from "../src/config/area.js";

const EMAIL = "demo@stayhub.vn";
const PASSWORD = "123456";

const [exist] = await pool.query("SELECT id FROM users WHERE email=?", [EMAIL]);
if (exist.length) {
  console.log(`Tài khoản demo đã tồn tại (${EMAIL}) → bỏ qua seed.`);
  await pool.end();
  process.exit(0);
}
const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  const ins = async (sql, args) => (await conn.query(sql, args))[0].insertId;
  const hash = await bcrypt.hash(PASSWORD, 12);
  const uid = await ins("INSERT INTO users(full_name,email,phone,password_hash) VALUES(?,?,?,?)", ["Chủ trọ Demo", EMAIL, "0900000000", hash]);
  const pA = await ins("INSERT INTO properties(owner_id,property_name,address,district,ward) VALUES(?,?,?,?,?)", [uid, "Khu trọ A", "12 Phạm Hùng", DISTRICT, "Phường 4"]);
  const pB = await ins("INSERT INTO properties(owner_id,property_name,address,district,ward) VALUES(?,?,?,?,?)", [uid, "Khu trọ B", "45 Dương Bá Trạc", DISTRICT, "Phường 1"]);
  const room = (p, n, fl, rent) => ins("INSERT INTO rooms(property_id,room_name,floor,area,listed_rent,default_deposit,max_occupants) VALUES(?,?,?,?,?,?,?)", [p, n, fl, 20, rent, rent, 3]);
  const r101 = await room(pA, "P.101", 1, 2500000);
  const r102 = await room(pA, "P.102", 1, 2600000);
  const r103 = await room(pA, "P.103", 1, 2500000);
  await conn.query("UPDATE rooms SET is_listed=1 WHERE room_id=?", [r103]); // phòng trống đăng công khai (chưa có ảnh)
  await ins("INSERT INTO users(full_name,email,phone,role,password_hash) VALUES(?,?,?,?,?)", ["Người thuê Demo", "tenant@stayhub.vn", "0911000000", "tenant", hash]);
  await room(pB, "P.201", 2, 3000000);
  const t1 = await ins("INSERT INTO tenants(owner_id,full_name,phone,id_number) VALUES(?,?,?,?)", [uid, "Nguyễn Minh Anh", "0911111111", "079200000001"]);
  const t2 = await ins("INSERT INTO tenants(owner_id,full_name,phone,id_number) VALUES(?,?,?,?)", [uid, "Trần Hoàng Nam", "0922222222", "079200000002"]);
  const sv = (p, n, u, price, type) => ins("INSERT INTO services(property_id,service_name,unit,unit_price,calc_type) VALUES(?,?,?,?,?)", [p, n, u, price, type]);
  const dien = await sv(pA, "Điện", "kWh", 3500, "metered");
  const nuoc = await sv(pA, "Nước", "m³", 20000, "metered");
  await sv(pA, "Internet", "tháng", 100000, "fixed");
  await sv(pA, "Rác", "tháng", 30000, "fixed");
  await sv(pB, "Điện", "kWh", 3500, "metered");

  const t = today();
  const monthStart = t.slice(0, 8) + "01";
  const lastMonthEnd = addDays(monthStart, -1);
  const lastMonthStart = lastMonthEnd.slice(0, 8) + "01";
  const c1 = await ins(
    `INSERT INTO contracts(room_id,tenant_id,contract_created_date,start_date,end_date,rent_amount,deposit_amount,billing_cycle_months,status)
     VALUES(?,?,?,?,?,?,?,1,'active')`, [r101, t1, lastMonthStart, lastMonthStart, addDays(t, 20), 2500000, 2500000]);
  await ins(
    `INSERT INTO contracts(room_id,tenant_id,contract_created_date,start_date,end_date,rent_amount,deposit_amount,billing_cycle_months,status)
     VALUES(?,?,?,?,?,?,?,1,'active')`, [r102, t2, lastMonthStart, lastMonthStart, addDays(t, 300), 2600000, 2600000]);

  const readE = await ins("INSERT INTO utility_readings(room_id,service_id,period_start,period_end,previous_reading,current_reading) VALUES(?,?,?,?,?,?)", [r101, dien, lastMonthStart, lastMonthEnd, 100, 168]);
  const readW = await ins("INSERT INTO utility_readings(room_id,service_id,period_start,period_end,previous_reading,current_reading) VALUES(?,?,?,?,?,?)", [r101, nuoc, lastMonthStart, lastMonthEnd, 10, 14]);
  const inv = await ins(
    `INSERT INTO invoices(invoice_code,contract_id,period_start,period_end,issue_date,due_date,status) VALUES(?,?,?,?,?,?,'partially_paid')`,
    [`HD-DEMO-0001`, c1, lastMonthStart, lastMonthEnd, monthStart, addDays(monthStart, 5)]);
  const item = (s, rid, n, u, q, p) => conn.query("INSERT INTO invoice_items(invoice_id,service_id,reading_id,item_name,unit,quantity,unit_price) VALUES(?,?,?,?,?,?,?)", [inv, s, rid, n, u, q, p]);
  await item(null, null, "Tiền phòng P.101", "tháng", 1, 2500000);
  await item(dien, readE, "Điện (100 → 168)", "kWh", 68, 3500);
  await item(nuoc, readW, "Nước (10 → 14)", "m³", 4, 20000);
  await conn.query("INSERT INTO payments(invoice_id,paid_at,amount,method,reference_code) VALUES(?,NOW(),?,?,?)", [inv, 1500000, "bank_transfer", "DEMO-001"]);
  await conn.commit();
  console.log(`✔ Đã tạo dữ liệu mẫu. Chủ trọ: ${EMAIL} / ${PASSWORD} — Người thuê: tenant@stayhub.vn / ${PASSWORD}`);
} catch (e) {
  await conn.rollback();
  console.error("✖ Seed thất bại:", e.sqlMessage || e.message);
  process.exitCode = 1;
} finally {
  conn.release();
  await pool.end();
}
