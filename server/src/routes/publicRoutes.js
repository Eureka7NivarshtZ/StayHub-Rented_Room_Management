import { Router } from "express";
import { areas, listRooms, getRoom } from "../controllers/publicController.js";
const r = Router();
r.get("/areas", areas);
r.get("/rooms", listRooms);
r.get("/rooms/:id", getRoom);
export default r;
