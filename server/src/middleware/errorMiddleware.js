const MYSQL_ERRORS = {
  ER_DUP_ENTRY: [409, "Dữ liệu bị trùng với bản ghi đã có."],
  ER_ROW_IS_REFERENCED_2: [409, "Không thể xóa/sửa vì dữ liệu đang được sử dụng ở nơi khác."],
  ER_NO_REFERENCED_ROW_2: [400, "Dữ liệu liên kết không tồn tại."],
  ER_CHECK_CONSTRAINT_VIOLATED: [400, "Dữ liệu vi phạm ràng buộc (kiểm tra lại số liệu/ngày tháng)."],
  ER_DATA_TOO_LONG: [400, "Dữ liệu nhập quá dài."],
  ER_BAD_NULL_ERROR: [400, "Thiếu dữ liệu bắt buộc."],
  ER_WARN_DATA_OUT_OF_RANGE: [400, "Giá trị số vượt quá giới hạn cho phép."],
  ER_LOCK_DEADLOCK: [409, "Hệ thống đang bận, vui lòng thử lại."],
};

export function notFoundHandler(_req, res) {
  res.status(404).json({ message: "Không tìm thấy API." });
}

export default function errorMiddleware(err, _req, res, _next) {
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ message: "Dữ liệu gửi lên không hợp lệ." });
  const mapped = MYSQL_ERRORS[err.code];
  if (mapped) {
    console.error(err.code, err.sqlMessage);
    return res.status(mapped[0]).json({ message: mapped[1] });
  }
  console.error(err);
  res.status(500).json({ message: "Đã xảy ra lỗi từ máy chủ." });
}
