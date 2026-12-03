import "dotenv/config";
import mysql from "mysql2/promise";

const required = ["DB_HOST", "DB_USER", "DB_NAME"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(
    `Thiếu biến môi trường database: ${missing.join(", ")} (xem server/.env)`,
  );
}

export const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "stayhub",
  // Chỉ bật (true) khi MySQL chạy trên máy bạn và gặp lỗi PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED.
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
};

const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Phải trùng collation của view (tạo bằng Workbench/MySQL 8) để tránh lỗi "Illegal mix of collations"
  charset: "UTF8MB4_0900_AI_CI",
  dateStrings: true, // DATE/DATETIME trả về chuỗi, tránh lệch múi giờ
  decimalNumbers: true, // DECIMAL/SUM trả về number thay vì chuỗi
});

export async function testConnection() {
  const [rows] = await pool.query("SELECT 1 AS ok, DATABASE() AS db");
  return rows[0];
}

export default pool;
