import { Router } from "express";
import { listMessages, sendMessage, unread } from "../controllers/chatController.js";
const r = Router();
r.get("/unread", unread);
r.get("/:requestId/messages", listMessages);
r.post("/:requestId/messages", sendMessage);
export default r;
