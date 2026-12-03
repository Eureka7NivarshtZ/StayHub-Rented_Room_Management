import { Avatar, Badge, Button, Dropdown, Menu, Space } from "antd";
import { DownOutlined, LogoutOutlined, UserOutlined } from "@ant-design/icons";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import useUnread from "../hooks/useUnread";
import "./TenantLayout.scss";

export default function TenantLayout() {
  const { user, isAuthenticated, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const isTenant = isAuthenticated && user?.role === "tenant";
  const { unreadMessages } = useUnread(isTenant);

  const items = [
    { key: "/tenant", label: "Tìm phòng" },
    ...(isTenant
      ? [
          { key: "/tenant/requests", label: <Badge count={unreadMessages} size="small" offset={[8, 0]}>Yêu cầu của tôi</Badge> },
          { key: "/tenant/rental", label: "Hợp đồng & hóa đơn" },
        ]
      : []),
  ];
  const selected = [...items].reverse().find((i) => loc.pathname === i.key || (i.key !== "/tenant" && loc.pathname.startsWith(i.key)))?.key || "/tenant";

  const userMenu = [
    { key: "account", icon: <UserOutlined />, label: "Tài khoản", onClick: () => nav("/tenant/account") },
    { key: "logout", icon: <LogoutOutlined />, label: "Đăng xuất", onClick: () => { signOut(); nav("/tenant"); } },
  ];

  return (
    <div className="tenant-shell">
      <header className="tenant-topbar">
        <div className="inner">
          <div className="brand" onClick={() => nav("/tenant")}>
            <span className="mark">S</span>
            <span>STAYHUB<small>Tìm phòng trọ</small></span>
          </div>
          <Menu mode="horizontal" selectedKeys={[selected]} items={items} onClick={({ key }) => nav(key)} />
          {isAuthenticated && user ? (
            isTenant ? (
              <Dropdown menu={{ items: userMenu }} trigger={["click"]}>
                <Button type="text">
                  <Space>
                    <Avatar size={28} style={{ background: "#dbeafe", color: "#1d4ed8" }}>{(user.fullName || "?")[0]}</Avatar>
                    <span>{user.fullName}</span>
                    <DownOutlined />
                  </Space>
                </Button>
              </Dropdown>
            ) : (
              <Button type="primary" onClick={() => nav("/dashboard")}>Về khu quản lý</Button>
            )
          ) : (
            <Space>
              <Button onClick={() => nav("/login", { state: { from: loc.pathname } })}>Đăng nhập</Button>
              <Button type="primary" onClick={() => nav("/register?role=tenant", { state: { from: loc.pathname } })}>Đăng ký</Button>
            </Space>
          )}
        </div>
      </header>
      <main className="tenant-content"><Outlet /></main>
      <footer className="tenant-footer">
        StayHub © 2026 · Bạn là chủ trọ? <Link to="/login">Đăng nhập khu quản lý</Link>
      </footer>
    </div>
  );
}
