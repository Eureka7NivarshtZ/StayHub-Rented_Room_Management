import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../config/database.js";
import { HttpError } from "../utils/http.js";
import { phone as vPhone, requiredStr } from "../utils/validate.js";
function token(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role || "landlord" },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" },
  );
}
export async function register(req, res, next) {
  try {
    const { fullName, email, phone, password } = req.body;
    const role = req.body.role === "tenant" ? "tenant" : "landlord";
    if (!fullName?.trim() || !email?.trim() || !password)
      return res
        .status(400)
        .json({ message: "Vui lòng nhập họ tên, email và mật khẩu." });
    if (password.length < 6)
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự." });
    const normalized = email.trim().toLowerCase();
    const [found] = await pool.execute("SELECT id FROM users WHERE email=?", [
      normalized,
    ]);
    if (found.length)
      return res.status(409).json({ message: "Email này đã được đăng ký." });
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      "INSERT INTO users(full_name,email,phone,role,password_hash) VALUES(?,?,?,?,?)",
      [fullName.trim(), normalized, phone || null, role, hash],
    );
    const user = {
      id: result.insertId,
      fullName: fullName.trim(),
      email: normalized,
      phone: phone || null,
      role,
    };
    res
      .status(201)
      .json({ message: "Đăng ký thành công.", token: token(user), user });
  } catch (e) {
    next(e);
  }
}
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res
        .status(400)
        .json({ message: "Vui lòng nhập email và mật khẩu." });
    const [rows] = await pool.execute(
      "SELECT id,full_name AS fullName,email,phone,role,password_hash FROM users WHERE email=?",
      [email.trim().toLowerCase()],
    );
    if (!rows.length)
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không chính xác." });
    const user = rows[0];
    if (!(await bcrypt.compare(password, user.password_hash)))
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không chính xác." });
    delete user.password_hash;
    res.json({ message: "Đăng nhập thành công.", token: token(user), user });
  } catch (e) {
    next(e);
  }
}

export async function me(req, res) {
  const [rows] = await pool.execute(
    "SELECT id,full_name AS fullName,email,phone,role FROM users WHERE id=?",
    [req.user.id],
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy tài khoản.");
  res.json({ user: rows[0] });
}

export async function updateProfile(req, res) {
  const fullName = requiredStr(req.body.fullName, "họ tên", 150);
  const phone = vPhone(req.body.phone);
  await pool.execute("UPDATE users SET full_name=?, phone=? WHERE id=?", [
    fullName,
    phone,
    req.user.id,
  ]);
  const [rows] = await pool.execute(
    "SELECT id,full_name AS fullName,email,phone,role FROM users WHERE id=?",
    [req.user.id],
  );
  res.json({ message: "Đã cập nhật thông tin.", user: rows[0] });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword)
    throw new HttpError(400, "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.");
  if (newPassword.length < 6)
    throw new HttpError(400, "Mật khẩu mới phải có ít nhất 6 ký tự.");
  const [rows] = await pool.execute("SELECT password_hash FROM users WHERE id=?", [
    req.user.id,
  ]);
  if (!rows.length || !(await bcrypt.compare(currentPassword, rows[0].password_hash)))
    throw new HttpError(400, "Mật khẩu hiện tại không chính xác.");
  await pool.execute("UPDATE users SET password_hash=? WHERE id=?", [
    await bcrypt.hash(newPassword, 12),
    req.user.id,
  ]);
  res.json({ message: "Đã đổi mật khẩu." });
}
