import express from "express";
import cors from "cors";
import pool from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import propertyRoutes from "./routes/propertyRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import tenantRoutes from "./routes/tenantRoutes.js";
import contractRoutes from "./routes/contractRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import utilityRoutes from "./routes/utilityRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import portalRoutes from "./routes/portalRoutes.js";
import requestRoutes from "./routes/requestRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import auth from "./middleware/authMiddleware.js";
import { requireRole } from "./middleware/roleMiddleware.js";
import errorMiddleware, { notFoundHandler } from "./middleware/errorMiddleware.js";
import { camelizeResponse } from "./utils/http.js";

const app = express();
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json());
app.use(camelizeResponse);

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ success: true, message: "StayHub API is running", database: "connected" });
  } catch {
    res.status(503).json({ success: false, message: "API chạy nhưng không kết nối được database", database: "disconnected" });
  }
});
const landlord = [auth, requireRole("landlord")];
const tenant = [auth, requireRole("tenant")];
app.use("/api/auth", authRoutes);
app.use("/api/public", publicRoutes); // không cần đăng nhập: danh sách phòng cho người thuê
app.use("/api/notifications", auth, notificationRoutes); // chuông thông báo (cả hai vai trò)
app.use("/api/chat", auth, chatRoutes); // cả chủ trọ và người thuê
app.use("/api/portal", ...tenant, portalRoutes); // người thuê
app.use("/api/dashboard", ...landlord, dashboardRoutes);
app.use("/api/properties", ...landlord, propertyRoutes);
app.use("/api/rooms", ...landlord, roomRoutes);
app.use("/api/tenants", ...landlord, tenantRoutes);
app.use("/api/contracts", ...landlord, contractRoutes);
app.use("/api/invoices", ...landlord, invoiceRoutes);
app.use("/api/utilities", ...landlord, utilityRoutes);
app.use("/api/requests", ...landlord, requestRoutes);
app.use("/api", notFoundHandler);
app.use(errorMiddleware);
export default app;
