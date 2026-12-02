import dotenv from "dotenv";
dotenv.config();
import app from "./src/app.js";
import { dbConfig, testConnection } from "./src/config/database.js";

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    const { db } = await testConnection();
    console.log(
      `✔ Đã kết nối MySQL (${dbConfig.host}:${dbConfig.port}, database: ${db})`,
    );
  } catch (e) {
    console.error(`✖ Không kết nối được MySQL: ${e.code || ""} ${e.message}`);
    if (e.code === "ER_BAD_DB_ERROR")
      console.error("  → Chưa có database. Chạy: npm run db:init");
    else if (e.code === "ER_ACCESS_DENIED_ERROR")
      console.error("  → Sai DB_USER / DB_PASSWORD trong server/.env");
    else if (e.code === "ECONNREFUSED")
      console.error("  → MySQL chưa chạy hoặc sai DB_HOST / DB_PORT");
    process.exit(1);
  }
  app.listen(PORT, () =>
    console.log(`StayHub API chạy tại http://localhost:${PORT}`),
  );
}
start();
