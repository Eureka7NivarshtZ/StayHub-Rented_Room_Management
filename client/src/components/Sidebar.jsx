import {
  HomeOutlined,
  ApartmentOutlined,
  AppstoreOutlined,
  TeamOutlined,
  FileTextOutlined,
  DollarOutlined,
  ThunderboltOutlined,
  SettingOutlined,
  MessageOutlined,
} from "@ant-design/icons";
import { Menu } from "antd";
import { useLocation, useNavigate } from "react-router-dom";

const items = [
  { key: "/dashboard", icon: <HomeOutlined />, label: "Tổng quan" },
  { key: "/properties", icon: <ApartmentOutlined />, label: "Khu trọ" },
  { key: "/rooms", icon: <AppstoreOutlined />, label: "Phòng" },
  { key: "/requests", icon: <MessageOutlined />, label: "Yêu cầu thuê" },
  { key: "/tenants", icon: <TeamOutlined />, label: "Người thuê" },
  { key: "/contracts", icon: <FileTextOutlined />, label: "Hợp đồng" },
  { key: "/invoices", icon: <DollarOutlined />, label: "Hóa đơn" },
  { key: "/utilities", icon: <ThunderboltOutlined />, label: "Điện nước" },
  { key: "/settings", icon: <SettingOutlined />, label: "Cài đặt" },
];

export default function Sidebar({ collapsed, inDrawer = false, onNavigate }) {
  const nav = useNavigate(),
    loc = useLocation();
  return (
    <aside className={`sidebar${inDrawer ? " sidebar--drawer" : ""}`}>
      <div className="brand">
        <span className="brand-mark">S</span>
        {!collapsed && (
          <span className="brand-text">
            <b>STAYHUB</b>
            <small>Quản lý nhà trọ</small>
          </span>
        )}
      </div>
      <div className="sidebar-scroll">
        {!collapsed && <div className="sidebar-caption">MENU</div>}
        <Menu
          mode="inline"
          theme="dark"
          inlineCollapsed={collapsed}
          selectedKeys={[
            items.find((i) => loc.pathname.startsWith(i.key))?.key,
          ]}
          items={items}
          onClick={({ key }) => {
            nav(key);
            onNavigate?.();
          }}
        />
      </div>
      {!collapsed && (
        <div className="sidebar-bottom">Quản lý nhà trọ đơn giản hơn</div>
      )}
    </aside>
  );
}
