import { Router } from "express";
import { list, accept, reject } from "../controllers/requestController.js";
const r = Router();
r.get("/", list);
r.post("/:id/accept", accept);
r.post("/:id/reject", reject);
export default r;
