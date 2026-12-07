import { useState } from "react";
import { Card, Descriptions, Drawer, Table, Tabs, Tag } from "antd";
import PageHeader from "../../components/common/PageHeader";
import StatusTag from "../../components/common/StatusTag";
import useLoad from "../../hooks/useLoad";
import { portalApi } from "../../services/stayhubService";
import { CONTRACT_STATUS, fmtDate, fmtDateTime, METHODS, money, PAYMENT_STATUS } from "../../utils/format";

function InvoiceDrawer({ id, onClose }) {
  const [inv, loading] = useLoad(() => (id ? portalApi.invoice(id) : Promise.resolve({ data: null })), [id], null);
  return (
    <Drawer title={inv ? `Hóa đơn ${inv.invoiceCode}` : "Hóa đơn"} open={!!id} onClose={onClose} width="min(640px, 100vw)" loading={loading && !inv}>
      {inv && (
        <>
          <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
            <Descriptions.Item label="Phòng">{inv.propertyName} - {inv.roomName}</Descriptions.Item>
            <Descriptions.Item label="Kỳ thu">{fmtDate(inv.periodStart)} – {fmtDate(inv.periodEnd)}</Descriptions.Item>
            <Descriptions.Item label="Hạn thanh toán">{fmtDate(inv.dueDate)}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái"><StatusTag map={PAYMENT_STATUS} value={inv.paymentStatus} /> {inv.isOverdue && <Tag color="error">Quá hạn</Tag>}</Descriptions.Item>
            <Descriptions.Item label="Tổng">{money(inv.totalAmount)}</Descriptions.Item>
            <Descriptions.Item label="Còn phải trả"><b style={{ color: inv.balance > 0 ? "#cf1322" : undefined }}>{money(inv.balance)}</b></Descriptions.Item>
          </Descriptions>
          <h4 style={{ margin: "18px 0 8px" }}>Các khoản thu</h4>
          <Table size="small" rowKey="invoiceItemId" pagination={false} dataSource={inv.items}
            columns={[
              { title: "Khoản thu", dataIndex: "itemName" },
              { title: "SL", render: (_, r) => `${r.quantity} ${r.unit}` },
              { title: "Đơn giá", dataIndex: "unitPrice", render: money },
              { title: "Thành tiền", dataIndex: "amount", render: money },
            ]} />
          <h4 style={{ margin: "18px 0 8px" }}>Đã thanh toán</h4>
          <Table size="small" rowKey="paymentId" pagination={false} dataSource={inv.payments} locale={{ emptyText: "Chưa có thanh toán" }}
            columns={[
              { title: "Thời gian", dataIndex: "paidAt", render: fmtDateTime },
              { title: "Số tiền", dataIndex: "amount", render: money },
              { title: "Hình thức", dataIndex: "method", render: (v) => METHODS.find((m) => m.value === v)?.label || v },
            ]} />
        </>
      )}
    </Drawer>
  );
}

export default function MyRental() {
  const [contracts, loadingC] = useLoad(() => portalApi.contracts(), []);
  const [invoices, loadingI] = useLoad(() => portalApi.invoices(), []);
  const [viewId, setViewId] = useState(null);
  const debt = invoices.reduce((s, i) => s + (i.paymentStatus === "cancelled" ? 0 : i.balance), 0);

  return (
    <div>
      <PageHeader title="Hợp đồng & hóa đơn" description="Thông tin thuê phòng do chủ trọ lập (chỉ xem)." />
      <Card>
        <Tabs items={[
          {
            key: "contracts", label: "Hợp đồng",
            children: (
              <Table rowKey="contractId" loading={loadingC} dataSource={contracts} scroll={{ x: true }} locale={{ emptyText: "Chưa có hợp đồng nào. Hợp đồng sẽ hiện ở đây sau khi chủ trọ lập cho bạn." }}
                columns={[
                  { title: "Phòng", render: (_, r) => <span><b>{r.roomName}</b><br /><small>{r.propertyName}</small></span> },
                  { title: "Chủ trọ", dataIndex: "landlordName" },
                  { title: "Thời hạn", render: (_, r) => `${fmtDate(r.startDate)} → ${r.endDate ? fmtDate(r.endDate) : "không thời hạn"}` },
                  { title: "Tiền thuê", dataIndex: "rentAmount", render: money },
                  { title: "Tiền cọc", dataIndex: "depositAmount", render: money },
                  { title: "Trạng thái", dataIndex: "displayStatus", render: (v) => <StatusTag map={CONTRACT_STATUS} value={v} /> },
                ]} />
            ),
          },
          {
            key: "invoices", label: `Hóa đơn${debt > 0 ? ` (còn nợ ${money(debt)})` : ""}`,
            children: (
              <Table rowKey="invoiceId" loading={loadingI} dataSource={invoices} scroll={{ x: true }} locale={{ emptyText: "Chưa có hóa đơn nào." }}
                columns={[
                  { title: "Mã HĐ", dataIndex: "invoiceCode", render: (v, r) => <a onClick={() => setViewId(r.invoiceId)}>{v}</a> },
                  { title: "Phòng", render: (_, r) => `${r.propertyName} - ${r.roomName}` },
                  { title: "Kỳ thu", render: (_, r) => `${fmtDate(r.periodStart)} – ${fmtDate(r.periodEnd)}` },
                  { title: "Hạn", dataIndex: "dueDate", render: fmtDate },
                  { title: "Tổng", dataIndex: "totalAmount", render: money },
                  { title: "Còn lại", dataIndex: "balance", render: money },
                  { title: "Trạng thái", dataIndex: "paymentStatus", render: (v, r) => <><StatusTag map={PAYMENT_STATUS} value={v} />{r.isOverdue && <Tag color="error">Quá hạn</Tag>}</> },
                ]} />
            ),
          },
        ]} />
      </Card>
      <InvoiceDrawer id={viewId} onClose={() => setViewId(null)} />
    </div>
  );
}
