import { useState } from "react";
import { Alert, Button, Card, DatePicker, Descriptions, Drawer, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, message } from "antd";
import { DeleteOutlined, MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import PageHeader from "../../components/common/PageHeader";
import StatusTag from "../../components/common/StatusTag";
import MoneyInput from "../../components/common/MoneyInput";
import useLoad from "../../hooks/useLoad";
import { contractApi, invoiceApi, propertyApi } from "../../services/stayhubService";
import { errMsg, fmtDate, fmtDateTime, METHODS, money, PAYMENT_STATUS, toOptions } from "../../utils/format";

const D = "YYYY-MM-DD";
const methodLabel = (v) => METHODS.find((m) => m.value === v)?.label || v;

/* ---------- Modal lập hóa đơn ---------- */
function CreateInvoiceModal({ open, onClose, onCreated }) {
  const [contracts] = useLoad(() => contractApi.list(), []);
  const [form] = Form.useForm();
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const usable = contracts.filter((c) => ["active", "ended"].includes(c.status));

  function range() {
    const r = form.getFieldValue("period");
    return r ? { periodStart: r[0].format(D), periodEnd: r[1].format(D) } : null;
  }
  async function doPreview() {
    const contractId = form.getFieldValue("contractId");
    const p = range();
    if (!contractId || !p) return message.warning("Chọn hợp đồng và kỳ thu trước.");
    try {
      setPreview((await invoiceApi.preview({ contractId, ...p })).data);
    } catch (e) {
      message.error(errMsg(e));
    }
  }
  async function submit(v) {
    setBusy(true);
    const issueDate = v.issueDate ? v.issueDate.format(D) : undefined;
    try {
      const res = await invoiceApi.create({
        contractId: v.contractId,
        ...range(),
        issueDate,
        dueDate: v.dueDate ? v.dueDate.format(D) : undefined,
        note: v.note,
        extraItems: v.extraItems,
      });
      message.success(res.message);
      setPreview(null);
      onCreated(res.data);
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  function afterOpen(o) {
    if (o) {
      form.resetFields();
      setPreview(null);
      form.setFieldsValue({ period: [dayjs().startOf("month"), dayjs().endOf("month")], issueDate: dayjs(), dueDate: dayjs().add(7, "day") });
    }
  }

  return (
    <Modal title="Lập hóa đơn" open={open} onCancel={onClose} onOk={() => form.submit()} confirmLoading={busy}
      okText="Lập hóa đơn" cancelText="Hủy" width={720} afterOpenChange={afterOpen} forceRender>
      <Form form={form} layout="vertical" onFinish={submit}>
        <Form.Item name="contractId" label="Hợp đồng" rules={[{ required: true, message: "Chọn hợp đồng" }]}>
          <Select showSearch optionFilterProp="label" onChange={() => setPreview(null)}
            options={usable.map((c) => ({ value: c.contractId, label: `${c.propertyName} - ${c.roomName} · ${c.tenantName}` }))} />
        </Form.Item>
        <Form.Item name="period" label="Kỳ thu" rules={[{ required: true, message: "Chọn kỳ thu" }]}>
          <DatePicker.RangePicker format="DD/MM/YYYY" allowClear={false} onChange={() => setPreview(null)} />
        </Form.Item>
        <Space style={{ display: "flex" }} align="start">
          <Form.Item name="issueDate" label="Ngày lập"><DatePicker format="DD/MM/YYYY" allowClear={false} /></Form.Item>
          <Form.Item name="dueDate" label="Hạn thanh toán"><DatePicker format="DD/MM/YYYY" allowClear={false} /></Form.Item>
        </Space>
        <Form.List name="extraItems">
          {(fields, { add, remove }) => (
            <>
              <div style={{ marginBottom: 8 }}><b>Khoản thu thêm (tùy chọn)</b></div>
              {fields.map((f) => (
                <Space key={f.key} align="baseline" wrap>
                  <Form.Item name={[f.name, "itemName"]} rules={[{ required: true, message: "Nhập tên" }]}><Input placeholder="Tên khoản thu" /></Form.Item>
                  <Form.Item name={[f.name, "quantity"]} initialValue={1}><InputNumber min={0} placeholder="SL" /></Form.Item>
                  <Form.Item name={[f.name, "unitPrice"]} rules={[{ required: true, message: "Nhập đơn giá" }]}><MoneyInput placeholder="Đơn giá" /></Form.Item>
                  <MinusCircleOutlined onClick={() => remove(f.name)} />
                </Space>
              ))}
              <Button type="dashed" onClick={() => add()} icon={<PlusOutlined />} style={{ marginBottom: 16 }}>Thêm khoản thu</Button>
            </>
          )}
        </Form.List>
        <Form.Item name="note" label="Ghi chú"><Input.TextArea rows={2} maxLength={500} /></Form.Item>
      </Form>
      <Button onClick={doPreview}>Xem trước các khoản thu</Button>
      {preview && (
        <div style={{ marginTop: 12 }}>
          {preview.warnings.map((w) => <Alert key={w} type="warning" showIcon message={w} style={{ marginBottom: 6 }} />)}
          <Table size="small" pagination={false} rowKey={(r) => `${r.itemName}-${r.readingId ?? ""}`} dataSource={preview.lines}
            columns={[
              { title: "Khoản thu", dataIndex: "itemName" },
              { title: "SL", render: (_, r) => `${r.quantity} ${r.unit}` },
              { title: "Đơn giá", dataIndex: "unitPrice", render: money },
              { title: "Thành tiền", dataIndex: "amount", render: money },
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell colSpan={3}><b>Tổng (chưa gồm khoản thêm)</b></Table.Summary.Cell>
                <Table.Summary.Cell><b>{money(preview.total)}</b></Table.Summary.Cell>
              </Table.Summary.Row>
            )} />
        </div>
      )}
    </Modal>
  );
}

/* ---------- Drawer chi tiết + thu tiền ---------- */
function InvoiceDrawer({ invoiceId, onClose, onChanged }) {
  const [inv, loading, reload] = useLoad(
    () => (invoiceId ? invoiceApi.get(invoiceId) : Promise.resolve({ data: null })), [invoiceId], null);
  const [payOpen, setPayOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [payForm] = Form.useForm();
  const [itemForm] = Form.useForm();

  async function run(fn, after) {
    try {
      const res = await fn();
      message.success(res.message);
      after?.();
      reload();
      onChanged();
    } catch (e) {
      message.error(errMsg(e));
    }
  }
  function openPay() {
    payForm.resetFields();
    payForm.setFieldsValue({ amount: inv.balance, method: "cash", paidAt: dayjs() });
    setPayOpen(true);
  }
  async function submitPay(v) {
    setSaving(true);
    await run(
      () => invoiceApi.addPayment(inv.invoiceId, { ...v, paidAt: v.paidAt ? v.paidAt.format("YYYY-MM-DD HH:mm:ss") : undefined }),
      () => setPayOpen(false),
    );
    setSaving(false);
  }
  const editable = inv && inv.paymentStatus !== "cancelled";

  return (
    <Drawer title={inv ? `Hóa đơn ${inv.invoiceCode}` : "Hóa đơn"} open={!!invoiceId} onClose={onClose} width="min(720px, 100vw)" loading={loading && !inv}
      extra={inv && editable && (
        <Space>
          {inv.balance > 0 && <Button type="primary" onClick={openPay}>Thu tiền</Button>}
          {inv.paidAmount === 0 && (
            <Popconfirm title="Hủy hóa đơn này?" okText="Hủy hóa đơn" cancelText="Đóng" onConfirm={() => run(() => invoiceApi.cancel(inv.invoiceId))}>
              <Button danger>Hủy hóa đơn</Button>
            </Popconfirm>
          )}
        </Space>
      )}>
      {inv && (
        <>
          <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
            <Descriptions.Item label="Phòng">{inv.propertyName} - {inv.roomName}</Descriptions.Item>
            <Descriptions.Item label="Người thuê">{inv.tenantName}</Descriptions.Item>
            <Descriptions.Item label="Kỳ thu">{fmtDate(inv.periodStart)} – {fmtDate(inv.periodEnd)}</Descriptions.Item>
            <Descriptions.Item label="Hạn thanh toán">{fmtDate(inv.dueDate)}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái">
              <StatusTag map={PAYMENT_STATUS} value={inv.paymentStatus} /> {inv.isOverdue && <Tag color="error">Quá hạn</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày lập">{fmtDate(inv.issueDate)}</Descriptions.Item>
            <Descriptions.Item label="Tổng">{money(inv.totalAmount)}</Descriptions.Item>
            <Descriptions.Item label="Đã thu / Còn lại">{money(inv.paidAmount)} / <b style={{ color: inv.balance > 0 ? "#cf1322" : undefined }}>{money(inv.balance)}</b></Descriptions.Item>
            {inv.note && <Descriptions.Item label="Ghi chú" span={2}>{inv.note}</Descriptions.Item>}
          </Descriptions>

          <h4 style={{ margin: "20px 0 8px" }}>Các khoản thu</h4>
          <Table size="small" rowKey="invoiceItemId" pagination={false} dataSource={inv.items}
            columns={[
              { title: "Khoản thu", dataIndex: "itemName" },
              { title: "SL", render: (_, r) => `${r.quantity} ${r.unit}` },
              { title: "Đơn giá", dataIndex: "unitPrice", render: money },
              { title: "Thành tiền", dataIndex: "amount", render: money },
              editable && inv.items.length > 1 ? {
                title: "", width: 50,
                render: (_, r) => (
                  <Popconfirm title="Xóa khoản thu?" okText="Xóa" cancelText="Hủy" onConfirm={() => run(() => invoiceApi.removeItem(inv.invoiceId, r.invoiceItemId))}>
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                ),
              } : null,
            ].filter(Boolean)} />
          {editable && (
            <Form form={itemForm} layout="inline" style={{ marginTop: 10, rowGap: 8 }}
              onFinish={(v) => run(() => invoiceApi.addItem(inv.invoiceId, v), () => itemForm.resetFields())}>
              <Form.Item name="itemName" rules={[{ required: true, message: "Nhập tên" }]}><Input placeholder="Thêm khoản thu" /></Form.Item>
              <Form.Item name="quantity" initialValue={1}><InputNumber min={0} style={{ width: 70 }} /></Form.Item>
              <Form.Item name="unitPrice" rules={[{ required: true, message: "Nhập giá" }]}><MoneyInput style={{ width: 160 }} /></Form.Item>
              <Button htmlType="submit" icon={<PlusOutlined />}>Thêm</Button>
            </Form>
          )}

          <h4 style={{ margin: "20px 0 8px" }}>Lịch sử thanh toán</h4>
          <Table size="small" rowKey="paymentId" pagination={false} dataSource={inv.payments} locale={{ emptyText: "Chưa có thanh toán" }}
            columns={[
              { title: "Thời gian", dataIndex: "paidAt", render: fmtDateTime },
              { title: "Số tiền", dataIndex: "amount", render: money },
              { title: "Hình thức", dataIndex: "method", render: methodLabel },
              { title: "Mã tham chiếu", dataIndex: "referenceCode", render: (v) => v || "—" },
              { title: "Ghi chú", dataIndex: "note", render: (v) => v || "—" },
            ]} />

          <Modal title="Thu tiền" open={payOpen} onCancel={() => setPayOpen(false)} onOk={() => payForm.submit()}
            confirmLoading={saving} okText="Ghi nhận" cancelText="Hủy" forceRender>
            <Form form={payForm} layout="vertical" onFinish={submitPay}>
              <Form.Item name="amount" label={`Số tiền (còn lại ${money(inv.balance)})`} rules={[{ required: true, message: "Nhập số tiền" }]}>
                <MoneyInput max={inv.balance} min={1} />
              </Form.Item>
              <Form.Item name="method" label="Hình thức"><Select options={METHODS} /></Form.Item>
              <Form.Item name="paidAt" label="Thời điểm thu"><DatePicker showTime format="DD/MM/YYYY HH:mm" /></Form.Item>
              <Form.Item name="referenceCode" label="Mã giao dịch (nếu có)"><Input maxLength={100} /></Form.Item>
              <Form.Item name="note" label="Ghi chú"><Input maxLength={500} /></Form.Item>
            </Form>
          </Modal>
        </>
      )}
    </Drawer>
  );
}

export default function Invoices() {
  const [filters, setFilters] = useState({});
  const [properties] = useLoad(() => propertyApi.list(), []);
  const [rows, loading, reload] = useLoad(() => invoiceApi.list(filters), [filters]);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewId, setViewId] = useState(null);

  const columns = [
    { title: "Mã HĐ", dataIndex: "invoiceCode", render: (v, r) => <a onClick={() => setViewId(r.invoiceId)}>{v}</a> },
    { title: "Phòng", render: (_, r) => <span><b>{r.roomName}</b><br /><small>{r.propertyName}</small></span> },
    { title: "Người thuê", dataIndex: "tenantName" },
    { title: "Kỳ thu", render: (_, r) => `${fmtDate(r.periodStart)} – ${fmtDate(r.periodEnd)}` },
    { title: "Hạn", dataIndex: "dueDate", render: fmtDate },
    { title: "Tổng", dataIndex: "totalAmount", render: money },
    { title: "Còn lại", dataIndex: "balance", render: (v, r) => (r.paymentStatus === "cancelled" ? "—" : money(v)) },
    {
      title: "Trạng thái", dataIndex: "paymentStatus",
      render: (v, r) => <><StatusTag map={PAYMENT_STATUS} value={v} />{r.isOverdue && <Tag color="error">Quá hạn</Tag>}</>,
    },
    { title: "", align: "right", render: (_, r) => <Button size="small" onClick={() => setViewId(r.invoiceId)}>Chi tiết</Button> },
  ];

  return (
    <div>
      <PageHeader title="Hóa đơn" description="Lập hóa đơn theo kỳ và theo dõi thanh toán."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Lập hóa đơn</Button>} />
      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select allowClear placeholder="Tất cả khu trọ" style={{ width: 200 }}
            options={properties.map((p) => ({ value: p.propertyId, label: p.propertyName }))}
            onChange={(v) => setFilters((f) => ({ ...f, propertyId: v }))} />
          <Select allowClear placeholder="Tất cả trạng thái" style={{ width: 180 }} options={toOptions(PAYMENT_STATUS)}
            onChange={(v) => setFilters((f) => ({ ...f, paymentStatus: v }))} />
          <DatePicker picker="month" format="MM/YYYY" placeholder="Tháng"
            onChange={(d) => setFilters((f) => ({ ...f, month: d ? d.format("YYYY-MM") : undefined }))} />
          <span>Chỉ quá hạn <Switch size="small" onChange={(c) => setFilters((f) => ({ ...f, overdue: c ? "1" : undefined }))} /></span>
        </Space>
        <Table rowKey="invoiceId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      </Card>
      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)}
        onCreated={(inv) => { setCreateOpen(false); reload(); setViewId(inv.invoiceId); }} />
      <InvoiceDrawer invoiceId={viewId} onClose={() => setViewId(null)} onChanged={reload} />
    </div>
  );
}
