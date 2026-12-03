// Chạy: npm run db:init  → tạo database + toàn bộ bảng/view từ ../database/schema.sql
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const dir = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(dir, "../../database/schema.sql"), "utf8");

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
  multipleStatements: true,
  charset: "UTF8MB4_0900_AI_CI",
});
try {
  await conn.query(sql);
  const [t] = await conn.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema='stayhub'");
  console.log(`✔ Đã khởi tạo database stayhub (${t[0].n} bảng/view).`);
} catch (e) {
  console.error("✖ Lỗi khi chạy schema.sql:", e.sqlMessage || e.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
