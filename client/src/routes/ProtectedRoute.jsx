import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
export default function ProtectedRoute() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Tài khoản người thuê không được vào khu quản lý của chủ trọ
  if (user?.role === "tenant") return <Navigate to="/tenant" replace />;
  return <Outlet />;
}
