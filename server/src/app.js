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
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/tenants", tenantRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/utilities", utilityRoutes);
app.use("/api", notFoundHandler);
app.use(errorMiddleware);
export default app;
