import { Router } from "express";
import auth from "../middleware/authMiddleware.js";
import { overview } from "../controllers/dashboardController.js";
const r = Router();
r.use(auth);
r.get("/", overview);
export default r;
