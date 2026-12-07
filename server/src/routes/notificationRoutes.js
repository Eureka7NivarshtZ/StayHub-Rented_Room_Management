import { Router } from "express";
import { list } from "../controllers/notificationController.js";
const r = Router();
r.get("/", list);
export default r;
