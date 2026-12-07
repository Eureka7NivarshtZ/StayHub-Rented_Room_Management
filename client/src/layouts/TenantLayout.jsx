import { useEffect, useState } from "react";
import { Avatar, Button, Drawer, Dropdown, Menu, Space } from "antd";
import { DownOutlined, LogoutOutlined, MenuOutlined, UserOutlined } from "@ant-design/icons";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import NotificationBell from "../components/common/NotificationBell";
import useMediaQuery from "../hooks/useMediaQuery";
import "./TenantLayout.scss";

export default function TenantLayout() {
  const { user, isAuthenticated, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const isTenant = isAuthenticated && user?.role === "tenant";

  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const items = [
    { key: "/tenant", label: "Tìm phòng" },
    ...(isTenant
      ? [
          { key: "/tenant/requests", label: "Yêu cầu của tôi" },
          { key: "/tenant/rental", label: "Hợp đồng & hóa đơn" },
        ]
      : []),
  ];
  const selected = [...items].reverse().find((i) => loc.pathname === i.key || (i.key !== "/tenant" && loc.pathname.startsWith(i.key)))?.key || "/tenant";
  const go = ({ key }) => nav(key);

  const userMenu = [
    { key: "account", icon: <UserOutlined />, label: "Tài khoản", onClick: () => nav("/tenant/account") },
    { key: "logout", icon: <LogoutOutlined />, label: "Đăng xuất", onClick: () => { signOut(); nav("/tenant"); } },
  ];

  let right;
  if (isAuthenticated && user) {
    right = isTenant ? (
      <Space size={4}>
        <NotificationBell />
        <Dropdown menu={{ items: userMenu }} trigger={["click"]}>
          <Button type="text" className="tenant-user">
            <Space>
              <Avatar size={28} style={{ background: "#dbeafe", color: "#1d4ed8" }}>{(user.fullName || "?")[0]}</Avatar>
              <span className="tenant-user-name">{user.fullName}</span>
              <DownOutlined />
            </Space>
          </Button>
        </Dropdown>
      </Space>
    ) : (
      <Button type="primary" onClick={() => nav("/dashboard")}>Khu quản lý</Button>
    );
  } else {
    right = (
      <Space size={8}>
        <Button onClick={() => nav("/login", { state: { from: loc.pathname } })}>Đăng nhập</Button>
        <Button type="primary" className="tenant-register" onClick={() => nav("/register?role=tenant", { state: { from: loc.pathname } })}>Đăng ký</Button>
      </Space>
    );
  }

  return (
    <div className="tenant-shell">
      <header className="tenant-topbar">
        <div className="inner">
          {isMobile && <Button type="text" className="tenant-burger" aria-label="Mở menu" icon={<MenuOutlined />} onClick={() => setMenuOpen(true)} />}
          <div className="brand" onClick={() => nav("/tenant")}>
            <span className="mark">S</span>
            <span className="brand-text">STAYHUB<small>Tìm phòng trọ</small></span>
          </div>
          {isMobile ? <div style={{ flex: 1 }} /> : <Menu mode="horizontal" selectedKeys={[selected]} items={items} onClick={go} />}
          {right}
        </div>
      </header>
      {isMobile && (
        <Drawer placement="left" open={menuOpen} onClose={() => setMenuOpen(false)} width={260} title="StayHub">
          <Menu mode="inline" selectedKeys={[selected]} items={items} onClick={go} style={{ border: 0 }} />
          {!isAuthenticated && <div style={{ marginTop: 16, color: "#667085" }}>Đăng nhập để gửi yêu cầu thuê và chat với chủ trọ.</div>}
        </Drawer>
      )}
      <main className="tenant-content"><Outlet /></main>
      <footer className="tenant-footer">
        StayHub © 2026 · Bạn là chủ trọ? <Link to="/login">Đăng nhập khu quản lý</Link>
      </footer>
    </div>
  );
}
