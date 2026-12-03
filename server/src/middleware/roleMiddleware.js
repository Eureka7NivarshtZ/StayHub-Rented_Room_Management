// Dùng sau authMiddleware: chỉ cho phép các vai trò được liệt kê.
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role || "landlord")
    ? next()
    : res.status(403).json({ message: "Bạn không có quyền sử dụng chức năng này." });
