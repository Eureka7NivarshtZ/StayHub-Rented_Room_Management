import { useState } from "react";
import { Avatar, Badge, Button, Empty, List, Popover, Typography } from "antd";
import { BellOutlined, DollarOutlined, FileTextOutlined, MessageOutlined, UserAddOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import useNotifications from "../../hooks/useNotifications";
import { fmtTime } from "../../utils/format";

const TYPE = {
  request: { icon: <UserAddOutlined />, bg: "#dbeafe", color: "#1d4ed8" },
  message: { icon: <MessageOutlined />, bg: "#d1fae5", color: "#047857" },
  invoice: { icon: <DollarOutlined />, bg: "#ffedd5", color: "#c2410c" },
  contract: { icon: <FileTextOutlined />, bg: "#ede9fe", color: "#6d28d9" },
};

// Chuông thông báo tổng: tin nhắn chưa đọc, yêu cầu thuê mới, hóa đơn, hợp đồng... Bấm vào để tới đúng chỗ cần xử lý.
export default function NotificationBell({ enabled = true }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const { count, items } = useNotifications(enabled, loc.pathname + loc.search);

  const content = (
    <div style={{ width: "min(380px, 88vw)" }}>
      <div style={{ padding: "4px 4px 10px", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <Typography.Text strong style={{ fontSize: 15 }}>Thông báo</Typography.Text>
        {count > 0 && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{count} việc cần xem</Typography.Text>}
      </div>
      <div style={{ maxHeight: "min(420px, 60vh)", overflowY: "auto" }}>
        <List
          dataSource={items}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thông báo mới" /> }}
          renderItem={(it) => {
            const t = TYPE[it.type] || TYPE.request;
            return (
              <List.Item style={{ cursor: "pointer", padding: "10px 8px", borderRadius: 8 }}
                onClick={() => { setOpen(false); nav(it.link); }}>
                <List.Item.Meta
                  avatar={<Avatar style={{ background: t.bg, color: t.color }} icon={t.icon} />}
                  title={<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <Typography.Text strong ellipsis style={{ maxWidth: 230 }}>{it.title}</Typography.Text>
                    {it.type === "message" && <Badge count={it.count} size="small" />}
                  </div>}
                  description={<div>
                    <div style={{ color: "#475467" }}>{it.description}</div>
                    {it.time && <div style={{ fontSize: 11, color: "#98a2b3" }}>{fmtTime(it.time)}</div>}
                  </div>} />
              </List.Item>
            );
          }}
        />
      </div>
    </div>
  );

  return (
    <Popover content={content} trigger="click" placement="bottomRight" arrow={false} open={open} onOpenChange={setOpen}
      overlayInnerStyle={{ padding: 12 }}>
      <Badge count={count} size="small" overflowCount={99} offset={[-4, 4]}>
        <Button className="topbar-toggle" type="text" aria-label="Thông báo" icon={<BellOutlined />} />
      </Badge>
    </Popover>
  );
}
