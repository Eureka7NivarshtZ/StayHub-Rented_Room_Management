import { Router } from "express";
import {
  login,
  register,
  me,
  updateProfile,
  changePassword,
} from "../controllers/authController.js";
import auth from "../middleware/authMiddleware.js";
const router = Router();
router.post("/register", register);
router.post("/login", login);
router.get("/me", auth, me);
router.put("/profile", auth, updateProfile);
router.put("/password", auth, changePassword);
export default router;
