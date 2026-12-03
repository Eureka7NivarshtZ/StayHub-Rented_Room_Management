import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

// Các trang riêng của người thuê: cần đăng nhập bằng tài khoản role=tenant.
export default function TenantRoute() {
  const { isAuthenticated, user } = useAuth();
  const loc = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (user?.role !== "tenant") return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
