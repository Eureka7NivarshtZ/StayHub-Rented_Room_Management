import { Button, Descriptions, Popconfirm, Space, message } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import RequestBoard from "../../components/common/RequestBoard";
import StatusTag from "../../components/common/StatusTag";
import { useAuth } from "../../contexts/AuthContext";
import { portalApi } from "../../services/stayhubService";
import { errMsg, fmtDate, money, REQUEST_STATUS } from "../../utils/format";

export default function MyRequests() {
  const { user } = useAuth();
  const [params] = useSearchParams();

  async function cancel(id, reload) {
    try {
      message.success((await portalApi.cancelRequest(id)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  return (
    <div>
      <PageHeader title="Yêu cầu của tôi" description="Theo dõi trạng thái và trò chuyện với chủ trọ." />
      <RequestBoard
        meId={user?.id}
        initialId={params.get("open")}
        fetcher={() => portalApi.requests()}
        titleOf={(r) => `${r.propertyName} - ${r.roomName}`}
        subtitleOf={(r) => `Chủ trọ: ${r.landlordName}`}
        emptyText="Bạn chưa gửi yêu cầu thuê nào"
        renderDetail={(r, reload) => (
          <>
            <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
              <Descriptions.Item label="Phòng">{r.propertyName} - {r.roomName}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái"><StatusTag map={REQUEST_STATUS} value={r.status} /></Descriptions.Item>
              <Descriptions.Item label="Chủ trọ">{r.landlordName}</Descriptions.Item>
              <Descriptions.Item label="Giá thuê">{money(r.listedRent)}</Descriptions.Item>
              <Descriptions.Item label="Địa chỉ" span={2}>{r.address ? `${r.address}, ` : ""}{r.ward}</Descriptions.Item>
              <Descriptions.Item label="Dọn vào dự kiến">{fmtDate(r.desiredMoveIn)}</Descriptions.Item>
            </Descriptions>
            <Space style={{ marginTop: 12 }}>
              <Link to={`/tenant/rooms/${r.roomId}`}><Button>Xem phòng</Button></Link>
              {["pending", "accepted"].includes(r.status) && (
                <Popconfirm title="Hủy yêu cầu thuê này?" okText="Hủy yêu cầu" cancelText="Đóng" onConfirm={() => cancel(r.requestId, reload)}>
                  <Button danger>Hủy yêu cầu</Button>
                </Popconfirm>
              )}
            </Space>
          </>
        )}
      />
    </div>
  );
}
