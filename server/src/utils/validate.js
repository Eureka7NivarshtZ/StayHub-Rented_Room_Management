import { badRequest } from "./http.js";

export function id(v, label = "mã") {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`Giá trị ${label} không hợp lệ.`);
  return n;
}
export function requiredStr(v, label, max = 255) {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw badRequest(`Vui lòng nhập ${label}.`);
  if (s.length > max) throw badRequest(`${label} tối đa ${max} ký tự.`);
  return s;
}
export function optStr(v, label, max = 255) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (s.length > max) throw badRequest(`${label} tối đa ${max} ký tự.`);
  return s;
}
export function num(v, label, { required = true, min = 0, max = 1e12, def = null } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required && def === null) throw badRequest(`Vui lòng nhập ${label}.`);
    return def;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max)
    throw badRequest(`${label} không hợp lệ (tối thiểu ${min}).`);
  return n;
}
export function dateStr(v, label, { required = true } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required) throw badRequest(`Vui lòng nhập ${label}.`);
    return null;
  }
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))
    throw badRequest(`${label} không hợp lệ (định dạng YYYY-MM-DD).`);
  return v;
}
export function oneOf(v, list, label, def) {
  if ((v === undefined || v === null || v === "") && def !== undefined) return def;
  if (!list.includes(v)) throw badRequest(`${label} không hợp lệ.`);
  return v;
}
export function email(v, { required = false } = {}) {
  const s = optStr(v, "Email", 190);
  if (!s) {
    if (required) throw badRequest("Vui lòng nhập email.");
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw badRequest("Email không hợp lệ.");
  return s.toLowerCase();
}
export function phone(v) {
  const s = optStr(v, "Số điện thoại", 20);
  if (s && !/^[0-9+\-\s().]{6,20}$/.test(s)) throw badRequest("Số điện thoại không hợp lệ.");
  return s;
}
export function datetime(v, label) {
  if (!v) return null;
  const d = new Date(String(v).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) throw badRequest(`${label} không hợp lệ.`);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
