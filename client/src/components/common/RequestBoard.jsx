import { useEffect, useState } from "react";
import { Avatar, Badge, Card, Col, Empty, List, Row, Typography } from "antd";
import StatusTag from "./StatusTag";
import ChatPanel from "./ChatPanel";
import useLoad from "../../hooks/useLoad";
import { REQUEST_STATUS } from "../../utils/format";

// Bố cục dùng chung cho chủ trọ và người thuê: danh sách yêu cầu bên trái, chi tiết + chat bên phải.
export default function RequestBoard({ fetcher, meId, titleOf, subtitleOf, renderDetail, initialId, refreshMs = 10000, emptyText }) {
  const [rows, loading, reload] = useLoad(fetcher, []);
  const [selectedId, setSelectedId] = useState(initialId ? Number(initialId) : null);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reload(); }, refreshMs);
    return () => clearInterval(t);
  }, [reload, refreshMs]);
  useEffect(() => {
    if (!selectedId && rows.length) setSelectedId(rows[0].requestId);
  }, [rows, selectedId]);

  const selected = rows.find((r) => r.requestId === selectedId);

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card styles={{ body: { padding: 0 } }} loading={loading && !rows.length}>
          <List dataSource={rows} locale={{ emptyText: <Empty description={emptyText} /> }}
            renderItem={(r) => (
              <List.Item onClick={() => setSelectedId(r.requestId)}
                style={{ cursor: "pointer", padding: "12px 16px", background: r.requestId === selectedId ? "#eff6ff" : undefined }}>
                <List.Item.Meta
                  avatar={<Badge count={r.unreadCount} size="small"><Avatar shape="square" size={48} src={r.coverUrl}>{(titleOf(r) || "?")[0]}</Avatar></Badge>}
                  title={<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <Typography.Text strong ellipsis>{titleOf(r)}</Typography.Text>
                    <StatusTag map={REQUEST_STATUS} value={r.status} />
                  </div>}
                  description={<div>
                    <div style={{ fontSize: 12 }}>{subtitleOf(r)}</div>
                    <Typography.Text type="secondary" ellipsis style={{ display: "block", maxWidth: 260 }}>{r.lastMessage || "—"}</Typography.Text>
                  </div>} />
              </List.Item>
            )} />
        </Card>
      </Col>
      <Col xs={24} lg={15}>
        {selected ? (
          <Card>
            {renderDetail(selected, reload)}
            <div style={{ marginTop: 16 }}>
              <ChatPanel key={selected.requestId} requestId={selected.requestId} meId={meId}
                canSendHint={["pending", "accepted"].includes(selected.status)} onStatus={(s) => { if (s !== selected.status) reload(); }} />
            </div>
          </Card>
        ) : (
          <Card><Empty description="Chọn một yêu cầu để xem chi tiết và trò chuyện" /></Card>
        )}
      </Col>
    </Row>
  );
}
