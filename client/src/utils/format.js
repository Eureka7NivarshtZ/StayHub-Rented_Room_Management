import dayjs from "dayjs";

export const money = (v) =>
  `${new Intl.NumberFormat("vi-VN").format(Number(v || 0))} ₫`;
export const fmtDate = (v) => (v ? dayjs(v).format("DD/MM/YYYY") : "—");
export const fmtDateTime = (v) => (v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "—");
export const errMsg = (e, fallback = "Có lỗi xảy ra, vui lòng thử lại.") =>
  e?.response?.data?.message || fallback;

export const ROOM_STATUS = {
  occupied: { label: "Đang thuê", color: "success" },
  vacant: { label: "Phòng trống", color: "default" },
  holding: { label: "Giữ chỗ", color: "processing" },
  expiring: { label: "Sắp hết hạn", color: "warning" },
  expired: { label: "Quá hạn HĐ", color: "error" },
  maintenance: { label: "Bảo trì", color: "orange" },
  inactive: { label: "Ngưng dùng", color: "default" },
};
export const CONTRACT_STATUS = {
  holding: { label: "Giữ chỗ", color: "processing" },
  active: { label: "Đang thuê", color: "success" },
  expiring: { label: "Sắp hết hạn", color: "warning" },
  expired: { label: "Quá hạn", color: "error" },
  ended: { label: "Đã kết thúc", color: "default" },
  cancelled: { label: "Đã hủy", color: "default" },
};
export const PAYMENT_STATUS = {
  unpaid: { label: "Chưa thu", color: "error" },
  partially_paid: { label: "Thu một phần", color: "warning" },
  paid: { label: "Đã thu", color: "success" },
  cancelled: { label: "Đã hủy", color: "default" },
};
export const METHODS = [
  { value: "cash", label: "Tiền mặt" },
  { value: "bank_transfer", label: "Chuyển khoản" },
  { value: "e_wallet", label: "Ví điện tử" },
  { value: "other", label: "Khác" },
];
export const OPERATIONAL = [
  { value: "active", label: "Hoạt động" },
  { value: "maintenance", label: "Bảo trì" },
  { value: "inactive", label: "Ngưng dùng" },
];
export const toOptions = (map) =>
  Object.entries(map).map(([value, v]) => ({ value, label: v.label }));

export const REQUEST_STATUS = {
  pending: { label: "Chờ duyệt", color: "warning" },
  accepted: { label: "Đã chấp nhận", color: "success" },
  rejected: { label: "Bị từ chối", color: "error" },
  cancelled: { label: "Đã hủy", color: "default" },
};
export const fmtTime = (v) => (v ? dayjs(v).format("HH:mm DD/MM") : "");
