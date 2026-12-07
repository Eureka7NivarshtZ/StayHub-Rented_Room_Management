import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Drawer } from "antd";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import useMediaQuery from "../hooks/useMediaQuery";
import "./MainLayout.scss";

const STORAGE_KEY = "stayhub_sidebar_collapsed";

export default function MainLayout() {
  const isMobile = useMediaQuery("(max-width: 991px)");
  const loc = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);
  // Đổi trang hoặc xoay/đổi cỡ màn hình thì đóng menu kéo
  useEffect(() => { setDrawerOpen(false); }, [loc.pathname, isMobile]);

  return (
    <div className={`app-shell ${!isMobile && collapsed ? "is-collapsed" : ""}`}>
      {isMobile ? (
        <Drawer placement="left" open={drawerOpen} onClose={() => setDrawerOpen(false)} width={270} closable={false}
          styles={{ body: { padding: 0, background: "#0b1a33" } }}>
          <Sidebar collapsed={false} inDrawer onNavigate={() => setDrawerOpen(false)} />
        </Drawer>
      ) : (
        <Sidebar collapsed={collapsed} />
      )}
      <div className="main-area">
        <Header
          collapsed={collapsed}
          isMobile={isMobile}
          onToggle={() => (isMobile ? setDrawerOpen(true) : setCollapsed((v) => !v))}
        />
        <main className="content-area">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
