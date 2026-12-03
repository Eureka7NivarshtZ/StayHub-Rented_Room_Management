import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import ProtectedRoute from "./ProtectedRoute";
import TenantRoute from "./TenantRoute";
import TenantLayout from "../layouts/TenantLayout";
import TenantHome from "../pages/Tenant/TenantHome";
import RoomDetail from "../pages/Tenant/RoomDetail";
import MyRequests from "../pages/Tenant/MyRequests";
import MyRental from "../pages/Tenant/MyRental";
import Requests from "../pages/Requests/Requests";
import MainLayout from "../layouts/MainLayout";
import Landing from "../pages/Landing/Landing";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import Dashboard from "../pages/Dashboard/Dashboard";
import Properties from "../pages/Properties/Properties";
import Rooms from "../pages/Rooms/Rooms";
import Tenants from "../pages/Tenants/Tenants";
import Contracts from "../pages/Contracts/Contracts";
import Invoices from "../pages/Invoices/Invoices";
import Utilities from "../pages/Utilities/Utilities";
import Settings from "../pages/Settings/Settings";
function Home() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === "tenant" ? "/tenant" : "/dashboard"} replace />;
}
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/tenant" element={<TenantLayout />}>
        <Route index element={<TenantHome />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
        <Route element={<TenantRoute />}>
          <Route path="requests" element={<MyRequests />} />
          <Route path="rental" element={<MyRental />} />
          <Route path="account" element={<Settings />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/rooms" element={<Rooms />} />
          <Route path="/requests" element={<Requests />} />
          <Route path="/tenants" element={<Tenants />} />
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/utilities" element={<Utilities />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
