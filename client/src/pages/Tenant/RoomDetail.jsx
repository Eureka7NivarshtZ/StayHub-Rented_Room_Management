import { useEffect, useState } from "react";
import { Button, Card, Col, DatePicker, Descriptions, Form, Image, Input, Modal, Row, Skeleton, Table, Tag, Typography, message, Result } from "antd";
import { EnvironmentOutlined, MessageOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { portalApi, publicApi } from "../../services/stayhubService";
import { errMsg, money } from "../../utils/format";

export default function RoomDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const { user, isAuthenticated } = useAuth();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [active, setActive] = useState(0);
  const [form] = Form.useForm();

  useEffect(() => {
    setRoom(null); setError(""); setActive(0);
    publicApi.room(id).then((r) => setRoom(r.data)).catch((e) => setError(errMsg(e, "Không tải được phòng.")));
  }, [id]);

  function wantRent() {
    if (!isAuthenticated) {
      message.info("Vui lòng đăng nhập để gửi yêu cầu thuê.");
      return nav("/login", { state: { from: loc.pathname } });
    }
    if (user?.role !== "tenant") return message.warning("Tài khoản chủ trọ không thể gửi yêu cầu thuê. Hãy dùng tài khoản người thuê.");
    form.resetFields();
    setOpen(true);
  }
  async function submit(v) {
    setSending(true);
    try {
      const res = await portalApi.createRequest({
        roomId: room.roomId, message: v.message,
        desiredMoveIn: v.desiredMoveIn ? v.desiredMoveIn.format("YYYY-MM-DD") : undefined,
      });
      message.success(res.message);
      nav(`/tenant/requests?open=${res.data.requestId}`);
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSending(false);
    }
  }

  if (error) return <Result status="404" title="Không tìm thấy phòng" subTitle={error} extra={<Button type="primary" onClick={() => nav("/tenant")}>Về danh sách phòng</Button>} />;
  if (!room) return <Skeleton active paragraph={{ rows: 8 }} />;

  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(`${room.address || ""}, ${room.ward}, ${room.district}`)}&output=embed`;

  return (
    <div className="room-detail">
    <Row gutter={[20, 20]}>
      <Col xs={24} lg={16}>
        <Card styles={{ body: { padding: 12 } }}>
          {room.images.length ? (
            <Image.PreviewGroup>
              <Image src={room.images[active]} width="100%" height="min(380px, 62vw)" style={{ objectFit: "cover", borderRadius: 10 }} />
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                {room.images.map((u, i) => (
                  <img key={u} src={u} alt="" onClick={() => setActive(i)} style={{ width: 84, height: 64, objectFit: "cover", borderRadius: 8, cursor: "pointer", outline: i === active ? "2px solid #2563eb" : "none" }} />
                ))}
              </div>
            </Image.PreviewGroup>
          ) : <div style={{ height: 240, display: "grid", placeItems: "center", color: "#98a2b3" }}>Chưa có ảnh</div>}
        </Card>

        <Card title="Thông tin phòng" style={{ marginTop: 16 }}>
          <Descriptions column={{ xs: 1, sm: 2 }} size="small">
            <Descriptions.Item label="Khu trọ">{room.propertyName}</Descriptions.Item>
            <Descriptions.Item label="Phòng">{room.roomName}</Descriptions.Item>
            <Descriptions.Item label="Diện tích">{room.area ? `${room.area} m²` : "—"}</Descriptions.Item>
            <Descriptions.Item label="Tầng">{room.floor ?? "—"}</Descriptions.Item>
            <Descriptions.Item label="Số người tối đa">{room.maxOccupants ?? "—"}</Descriptions.Item>
            <Descriptions.Item label="Tiền cọc">{money(room.defaultDeposit)}</Descriptions.Item>
            <Descriptions.Item label="Chủ trọ">{room.landlordName}</Descriptions.Item>
            <Descriptions.Item label="Địa chỉ" span={2}><EnvironmentOutlined /> {room.address ? `${room.address}, ` : ""}{room.ward}, {room.district}</Descriptions.Item>
            {room.note && <Descriptions.Item label="Mô tả" span={2}>{room.note}</Descriptions.Item>}
          </Descriptions>
        </Card>

        {room.services.length > 0 && (
          <Card title="Dịch vụ & đơn giá" style={{ marginTop: 16 }}>
            <Table size="small" pagination={false} rowKey="serviceName" dataSource={room.services}
              columns={[
                { title: "Dịch vụ", dataIndex: "serviceName" },
                { title: "Đơn giá", render: (_, s) => `${money(s.unitPrice)} / ${s.unit}` },
                { title: "Cách tính", dataIndex: "calcType", render: (v) => <Tag>{v === "metered" ? "Theo chỉ số" : "Cố định/tháng"}</Tag> },
              ]} />
          </Card>
        )}

        <Card title="Vị trí" style={{ marginTop: 16 }} styles={{ body: { padding: 0 } }}>
          <iframe title="Bản đồ" src={mapSrc} width="100%" height="320" style={{ border: 0, display: "block", borderRadius: "0 0 10px 10px" }} loading="lazy" />
        </Card>
      </Col>

      <Col xs={24} lg={8}>
        <Card className="rent-card" style={{ position: "sticky", top: 84 }}>
          <Typography.Text type="secondary">Giá thuê</Typography.Text>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#2563eb" }}>{money(room.listedRent)}<small style={{ fontSize: 14, fontWeight: 400, color: "#667085" }}> / tháng</small></div>
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
            Gửi yêu cầu để chủ trọ liên hệ và trò chuyện với bạn ngay trên StayHub.
          </Typography.Paragraph>
          <Button type="primary" size="large" block icon={<MessageOutlined />} onClick={wantRent}>Tôi muốn thuê phòng này</Button>
        </Card>
      </Col>

      <Modal title="Gửi yêu cầu thuê" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} confirmLoading={sending} okText="Gửi yêu cầu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="desiredMoveIn" label="Ngày dự kiến dọn vào">
            <DatePicker format="DD/MM/YYYY" disabledDate={(d) => d && d < dayjs().startOf("day")} />
          </Form.Item>
          <Form.Item name="message" label="Lời nhắn cho chủ trọ">
            <Input.TextArea rows={4} maxLength={500} showCount placeholder="Ví dụ: Mình đi làm văn phòng, ở 1 người, muốn xem phòng vào cuối tuần..." />
          </Form.Item>
        </Form>
      </Modal>
    </Row>
    <div className="rent-bar">
      <div className="price">{money(room.listedRent)}<small>/ tháng</small></div>
      <Button type="primary" size="large" icon={<MessageOutlined />} onClick={wantRent}>Tôi muốn thuê</Button>
    </div>
    </div>
  );
}
