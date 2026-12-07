import { useEffect, useState } from "react";
import { Card, Col, Empty, Input, Pagination, Row, Select, Tag, Typography, message } from "antd";
import { EnvironmentOutlined, PictureOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { publicApi } from "../../services/stayhubService";
import { errMsg, money } from "../../utils/format";

const PRICES = [
  { value: "all", label: "Mọi mức giá" },
  { value: "0-2000000", label: "Dưới 2 triệu" },
  { value: "2000000-3000000", label: "2 – 3 triệu" },
  { value: "3000000-4000000", label: "3 – 4 triệu" },
  { value: "4000000-", label: "Trên 4 triệu" },
];
const SORTS = [
  { value: "newest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
  { value: "area_desc", label: "Diện tích lớn" },
];

export default function TenantHome() {
  const nav = useNavigate();
  const [areas, setAreas] = useState({ district: "", wards: [] });
  const [f, setF] = useState({ ward: undefined, price: "all", sort: "newest", q: "", page: 1 });
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => { publicApi.areas().then((r) => setAreas(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    const [min, max] = f.price === "all" ? ["", ""] : f.price.split("-");
    setLoading(true);
    publicApi
      .rooms({ ward: f.ward, minPrice: min, maxPrice: max, sort: f.sort, q: f.q || undefined, page: f.page, pageSize: 12 })
      .then((r) => { setRows(r.data); setTotal(r.total); })
      .catch((e) => message.error(errMsg(e, "Không tải được danh sách phòng.")))
      .finally(() => setLoading(false));
  }, [f]);

  const set = (patch) => setF((cur) => ({ ...cur, page: 1, ...patch }));

  return (
    <div>
      <div className="hero">
        <h1>Tìm phòng trọ tại {areas.district || "khu vực của bạn"}</h1>
        <p>Xem phòng trống, gửi yêu cầu và trò chuyện trực tiếp với chủ trọ.</p>
        <Row gutter={[10, 10]}>
          <Col xs={24} md={10}><Input.Search allowClear placeholder="Tìm theo tên khu trọ, địa chỉ" onSearch={(v) => set({ q: v })} /></Col>
          <Col xs={12} md={5}>
            <Select allowClear placeholder="Tất cả phường" style={{ width: "100%" }} value={f.ward}
              options={areas.wards.map((w) => ({ value: w, label: w }))} onChange={(v) => set({ ward: v })} />
          </Col>
          <Col xs={12} md={5}><Select style={{ width: "100%" }} value={f.price} options={PRICES} onChange={(v) => set({ price: v })} /></Col>
          <Col xs={24} md={4}><Select style={{ width: "100%" }} value={f.sort} options={SORTS} onChange={(v) => set({ sort: v })} /></Col>
        </Row>
      </div>

      <Typography.Text type="secondary">{loading ? "Đang tải..." : `${total} phòng phù hợp`}</Typography.Text>
      <Row gutter={[16, 16]} style={{ marginTop: 12 }}>
        {rows.map((r) => (
          <Col key={r.roomId} xs={24} sm={12} lg={8} xl={6}>
            <Card hoverable className="room-card" styles={{ body: { padding: 14 } }} onClick={() => nav(`/tenant/rooms/${r.roomId}`)}
              cover={<div className="room-cover" style={r.coverUrl ? { backgroundImage: `url(${r.coverUrl})` } : undefined}>{!r.coverUrl && <PictureOutlined style={{ fontSize: 32 }} />}</div>}>
              <div className="price">{money(r.listedRent)}<small style={{ fontWeight: 400, color: "#667085" }}> / tháng</small></div>
              <Typography.Text strong ellipsis style={{ display: "block", marginTop: 4 }}>{r.propertyName} - {r.roomName}</Typography.Text>
              <Typography.Text type="secondary" ellipsis style={{ display: "block", fontSize: 12 }}>
                <EnvironmentOutlined /> {r.address ? `${r.address}, ` : ""}{r.ward}
              </Typography.Text>
              <div style={{ marginTop: 8 }}>
                {r.area ? <Tag>{r.area} m²</Tag> : null}
                {r.maxOccupants ? <Tag>Tối đa {r.maxOccupants} người</Tag> : null}
                {r.floor != null ? <Tag>Tầng {r.floor}</Tag> : null}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
      {!loading && rows.length === 0 && <Empty style={{ marginTop: 40 }} description="Chưa có phòng nào phù hợp" />}
      {total > 12 && (
        <div style={{ textAlign: "center", marginTop: 24 }}>
          <Pagination current={f.page} pageSize={12} total={total} showSizeChanger={false} onChange={(page) => setF((c) => ({ ...c, page }))} />
        </div>
      )}
    </div>
  );
}
