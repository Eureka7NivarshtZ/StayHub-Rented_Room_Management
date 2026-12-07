import { Avatar, Button, Dropdown, Space } from "antd";
import {
  DownOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import NotificationBell from "./common/NotificationBell";

export default function Header({ collapsed, isMobile, onToggle }) {
  const { user, signOut } = useAuth(),
    nav = useNavigate();
  const name = user?.fullName || "Chủ trọ";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const items = [
    { key: "settings", label: "Cài đặt tài khoản", icon: <SettingOutlined />, onClick: () => nav("/settings") },
    {
      key: "logout",
      label: "Đăng xuất",
      icon: <LogoutOutlined />,
      onClick: () => {
        signOut();
        nav("/login");
      },
    },
  ];
  const toggleIcon = isMobile ? <MenuOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <Button
          className="topbar-toggle"
          type="text"
          aria-label={isMobile ? "Mở menu" : collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
          icon={toggleIcon}
          onClick={onToggle}
        />
        <div className="topbar-title">
          <b>Không gian quản lý</b>
          <small>Quản lý nhà trọ</small>
        </div>
      </div>
      <div className="topbar-right">
        <NotificationBell />
        <Dropdown menu={{ items }} trigger={["click"]}>
          <Button className="topbar-user" type="text">
            <Space>
              <Avatar size={28} style={{ background: "#d1fae5", color: "#047857" }}>
                {initials}
              </Avatar>
              <span className="topbar-user-name">{name}</span>
              <DownOutlined className="topbar-user-caret" />
            </Space>
          </Button>
        </Dropdown>
      </div>
    </header>
  );
}
