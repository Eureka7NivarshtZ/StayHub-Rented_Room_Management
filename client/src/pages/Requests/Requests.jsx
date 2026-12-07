import { useState } from "react";
import { Alert, Button, Descriptions, Popconfirm, Segmented, Space, message } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import RequestBoard from "../../components/common/RequestBoard";
import StatusTag from "../../components/common/StatusTag";
import { useAuth } from "../../contexts/AuthContext";
import { requestApi } from "../../services/stayhubService";
import { errMsg, fmtDate, fmtTime, REQUEST_STATUS } from "../../utils/format";

export default function Requests() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("all");
  const [params] = useSearchParams();

  async function decide(fn, id, reload) {
    try {
      message.success((await fn(id)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  return (
    <div>
      <PageHeader title="Yêu cầu thuê" description="Duyệt yêu cầu của người thuê và trò chuyện trực tiếp với họ."
        extra={<Segmented value={filter} onChange={setFilter}
          options={[{ value: "all", label: "Tất cả" }, { value: "pending", label: "Chờ duyệt" }, { value: "accepted", label: "Đã chấp nhận" }]} />} />
      <RequestBoard
        key={filter}
        meId={user?.id}
        initialId={params.get("open")}
        fetcher={() => requestApi.list(filter === "all" ? {} : { status: filter })}
        titleOf={(r) => r.tenantName}
        subtitleOf={(r) => `${r.propertyName} - ${r.roomName}`}
        emptyText="Chưa có yêu cầu thuê nào"
        renderDetail={(r, reload) => (
          <>
            <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
              <Descriptions.Item label="Người thuê">{r.tenantName}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái"><StatusTag map={REQUEST_STATUS} value={r.status} /></Descriptions.Item>
              <Descriptions.Item label="Điện thoại">{r.tenantPhone || "—"}</Descriptions.Item>
              <Descriptions.Item label="Email">{r.tenantEmail}</Descriptions.Item>
              <Descriptions.Item label="Phòng">{r.propertyName} - {r.roomName}</Descriptions.Item>
              <Descriptions.Item label="Muốn dọn vào">{fmtDate(r.desiredMoveIn)}</Descriptions.Item>
              <Descriptions.Item label="Gửi lúc">{fmtTime(r.createdAt)}</Descriptions.Item>
              {r.message && <Descriptions.Item label="Lời nhắn" span={2}>{r.message}</Descriptions.Item>}
            </Descriptions>
            {r.status === "pending" && (
              <Space style={{ marginTop: 12 }}>
                <Button type="primary" onClick={() => decide(requestApi.accept, r.requestId, reload)}>Chấp nhận</Button>
                <Popconfirm title="Từ chối yêu cầu này?" okText="Từ chối" cancelText="Đóng"
                  onConfirm={() => decide(requestApi.reject, r.requestId, reload)}>
                  <Button danger>Từ chối</Button>
                </Popconfirm>
              </Space>
            )}
            {r.status === "accepted" && (
              <Alert style={{ marginTop: 12 }} type="success" showIcon
                message={<span>Hãy hẹn người thuê xem phòng, rồi vào <Link to="/contracts">Hợp đồng</Link> để lập hợp đồng (người thuê đã có sẵn trong danh sách).</span>} />
            )}
          </>
        )}
      />
    </div>
  );
}
