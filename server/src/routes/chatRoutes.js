import { Router } from "express";
import { listMessages, sendMessage } from "../controllers/chatController.js";
const r = Router();
r.get("/:requestId/messages", listMessages);
r.post("/:requestId/messages", sendMessage);
export default r;
