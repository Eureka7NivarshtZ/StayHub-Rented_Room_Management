import { Card, Col, Empty, Row, Statistic, Table, Tag } from "antd";
import { AppstoreOutlined, DollarOutlined, HomeOutlined, TeamOutlined, WarningOutlined } from "@ant-design/icons";
import PageHeader from "../../components/common/PageHeader";
import StatusTag from "../../components/common/StatusTag";
import useLoad from "../../hooks/useLoad";
import { dashboardApi } from "../../services/stayhubService";
import { fmtDate, money, ROOM_STATUS } from "../../utils/format";

export default function Dashboard() {
  const [d, loading] = useLoad(() => dashboardApi.get(), [], null);
  if (!d) return <PageHeader title="Tổng quan" description={loading ? "Đang tải dữ liệu..." : "Không có dữ liệu."} />;

  const stat = (title, value, icon, extra = {}) => (
    <Col xs={24} sm={12} xl={6}>
      <Card><Statistic title={title} value={value} prefix={icon} {...extra} /></Card>
    </Col>
  );

  return (
    <div>
      <PageHeader title="Tổng quan" description="Theo dõi tình hình hoạt động các khu trọ của bạn." />
      <Row gutter={[16, 16]}>
        {stat("Tổng khu trọ", d.propertyCount, <HomeOutlined />)}
        {stat("Tổng số phòng", d.roomCount, <AppstoreOutlined />, { suffix: `/ ${d.vacantCount} trống` })}
        {stat("Đang có người thuê", d.occupiedCount, <TeamOutlined />)}
        {stat("Thu trong tháng", d.revenueThisMonth, <DollarOutlined />, { formatter: (v) => money(v) })}
        {stat("Công nợ phải thu", d.totalDebt, <WarningOutlined />, { formatter: (v) => money(v), valueStyle: d.totalDebt > 0 ? { color: "#cf1322" } : undefined })}
        {stat("Hóa đơn quá hạn", d.overdueCount, <WarningOutlined />, { suffix: `/ ${d.openInvoiceCount} chưa thu đủ` })}
        {stat("Phòng giữ chỗ", d.holdingCount, <AppstoreOutlined />)}
        {stat("Phòng bảo trì", d.maintenanceCount, <AppstoreOutlined />)}
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={12}>
          <Card title="Hợp đồng sắp hết hạn (30 ngày)">
            <Table size="small" rowKey="contractId" pagination={false} scroll={{ x: true }} dataSource={d.expiringContracts}
              locale={{ emptyText: <Empty description="Không có" /> }}
              columns={[
                { title: "Phòng", render: (_, r) => `${r.propertyName} - ${r.roomName}` },
                { title: "Người thuê", dataIndex: "tenantName" },
                { title: "Hết hạn", dataIndex: "endDate", render: fmtDate },
                { title: "Còn", dataIndex: "daysLeft", render: (v) => (v < 0 ? <Tag color="error">Quá {-v} ngày</Tag> : <Tag color="warning">{v} ngày</Tag>) },
              ]} />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Hóa đơn quá hạn">
            <Table size="small" rowKey="invoiceId" pagination={false} scroll={{ x: true }} dataSource={d.overdueInvoices}
              locale={{ emptyText: <Empty description="Không có" /> }}
              columns={[
                { title: "Phòng", render: (_, r) => `${r.propertyName} - ${r.roomName}` },
                { title: "Người thuê", dataIndex: "tenantName" },
                { title: "Hạn", dataIndex: "dueDate", render: fmtDate },
                { title: "Còn nợ", dataIndex: "balance", render: (v) => <b style={{ color: "#cf1322" }}>{money(v)}</b> },
              ]} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={14}>
          <Card title="Tình trạng phòng">
            <Table size="small" rowKey="roomId" pagination={false} dataSource={d.rooms} scroll={{ x: true }}
              columns={[
                { title: "Phòng", dataIndex: "roomName" },
                { title: "Khu trọ", dataIndex: "propertyName" },
                { title: "Người thuê", dataIndex: "tenantName", render: (v) => v || "Chưa có người thuê" },
                { title: "Trạng thái", dataIndex: "displayRoomStatus", render: (v) => <StatusTag map={ROOM_STATUS} value={v} /> },
              ]} />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card title="Doanh thu 6 tháng gần nhất">
            <Table size="small" rowKey="month" pagination={false} scroll={{ x: true }} dataSource={d.monthlyRevenue}
              locale={{ emptyText: <Empty description="Chưa có khoản thu" /> }}
              columns={[
                { title: "Tháng", dataIndex: "month" },
                { title: "Đã thu", dataIndex: "revenue", render: money },
              ]} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
