import { useEffect, useState } from "react";
import { Button, Card, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tabs, Tag, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import PageHeader from "../../components/common/PageHeader";
import MoneyInput from "../../components/common/MoneyInput";
import useLoad from "../../hooks/useLoad";
import { propertyApi, readingApi, roomApi, serviceApi } from "../../services/stayhubService";
import { errMsg, fmtDate, money } from "../../utils/format";

const CALC = [{ value: "metered", label: "Theo chỉ số (điện, nước)" }, { value: "fixed", label: "Cố định hàng tháng" }];

/* ---------------- Tab dịch vụ ---------------- */
function ServicesTab({ properties }) {
  const [propertyId, setPropertyId] = useState();
  const [rows, loading, reload] = useLoad(() => serviceApi.list({ propertyId }), [propertyId]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec) form.setFieldsValue(rec);
    else form.setFieldsValue({ propertyId, calcType: "metered", isActive: true });
    setOpen(true);
  }
  async function submit(v) {
    setSaving(true);
    try {
      const res = editing ? await serviceApi.update(editing.serviceId, v) : await serviceApi.create(v);
      message.success(res.message);
      setOpen(false);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }
  async function remove(rec) {
    try {
      message.success((await serviceApi.remove(rec.serviceId)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }
  const columns = [
    { title: "Dịch vụ", dataIndex: "serviceName", render: (v) => <b>{v}</b> },
    { title: "Khu trọ", dataIndex: "propertyName" },
    { title: "Đơn giá", render: (_, r) => `${money(r.unitPrice)} / ${r.unit}` },
    { title: "Cách tính", dataIndex: "calcType", render: (v) => (v === "metered" ? "Theo chỉ số" : "Cố định/tháng") },
    { title: "Áp dụng", dataIndex: "isActive", render: (v) => <Tag color={v ? "success" : "default"}>{v ? "Đang dùng" : "Tắt"}</Tag> },
    {
      title: "", align: "right", width: 110,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)} />
          <Popconfirm title="Xóa dịch vụ này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(r)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];
  const propOptions = properties.map((p) => ({ value: p.propertyId, label: p.propertyName }));
  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Select allowClear placeholder="Tất cả khu trọ" style={{ width: 200 }} options={propOptions} onChange={setPropertyId} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()} disabled={!properties.length}>Thêm dịch vụ</Button>
      </Space>
      <Table rowKey="serviceId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      <Modal title={editing ? "Sửa dịch vụ" : "Thêm dịch vụ"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="propertyId" label="Khu trọ" rules={[{ required: true, message: "Chọn khu trọ" }]}>
            <Select options={propOptions} disabled={!!editing} />
          </Form.Item>
          <Form.Item name="serviceName" label="Tên dịch vụ" rules={[{ required: true, message: "Nhập tên dịch vụ" }]}><Input maxLength={100} placeholder="Điện, Nước, Internet..." /></Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="unit" label="Đơn vị" rules={[{ required: true, message: "Nhập đơn vị" }]}><Input maxLength={30} placeholder="kWh, m³, tháng" /></Form.Item>
            <Form.Item name="unitPrice" label="Đơn giá" rules={[{ required: true, message: "Nhập đơn giá" }]}><MoneyInput /></Form.Item>
          </Space>
          <Form.Item name="calcType" label="Cách tính"><Select options={CALC} /></Form.Item>
          <Form.Item name="isActive" label="Đang áp dụng" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/* ---------------- Tab chỉ số ---------------- */
function ReadingsTab({ properties }) {
  const [filters, setFilters] = useState({ month: dayjs().format("YYYY-MM") });
  const [rows, loading, reload] = useLoad(() => readingApi.list(filters), [filters]);
  const [rooms] = useLoad(() => roomApi.list(), []);
  const [services] = useLoad(() => serviceApi.list(), []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const roomId = Form.useWatch("roomId", form);
  const serviceId = Form.useWatch("serviceId", form);
  const month = Form.useWatch("month", form);

  // Tự gợi ý chỉ số cũ = chỉ số mới của kỳ liền trước
  useEffect(() => {
    if (!open || editing || !roomId || !serviceId || !month) return;
    readingApi
      .suggest({ roomId, serviceId, periodStart: month.startOf("month").format("YYYY-MM-DD") })
      .then((r) => form.setFieldsValue({ previousReading: r.data.previousReading }))
      .catch(() => {});
  }, [open, editing, roomId, serviceId, month, form]);

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec)
      form.setFieldsValue({ ...rec, month: dayjs(rec.periodStart) });
    else form.setFieldsValue({ month: dayjs() });
    setOpen(true);
  }
  async function submit(v) {
    setSaving(true);
    const body = {
      roomId: v.roomId,
      serviceId: v.serviceId,
      periodStart: v.month.startOf("month").format("YYYY-MM-DD"),
      periodEnd: v.month.endOf("month").format("YYYY-MM-DD"),
      previousReading: v.previousReading,
      currentReading: v.currentReading,
      note: v.note,
    };
    try {
      const res = editing ? await readingApi.update(editing.readingId, body) : await readingApi.create(body);
      message.success(res.message);
      setOpen(false);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }
  async function remove(rec) {
    try {
      message.success((await readingApi.remove(rec.readingId)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  const selectedRoom = rooms.find((r) => r.roomId === roomId);
  const serviceOptions = services
    .filter((s) => s.calcType === "metered" && s.isActive && (!selectedRoom || s.propertyId === selectedRoom.propertyId))
    .map((s) => ({ value: s.serviceId, label: `${s.serviceName} (${s.unit})` }));

  const columns = [
    { title: "Phòng", render: (_, r) => <span><b>{r.roomName}</b><br /><small>{r.propertyName}</small></span> },
    { title: "Dịch vụ", dataIndex: "serviceName" },
    { title: "Kỳ", render: (_, r) => `${fmtDate(r.periodStart)} – ${fmtDate(r.periodEnd)}` },
    { title: "Chỉ số cũ", dataIndex: "previousReading" },
    { title: "Chỉ số mới", dataIndex: "currentReading" },
    { title: "Tiêu thụ", render: (_, r) => `${r.consumption} ${r.unit}` },
    { title: "Thành tiền (tạm tính)", dataIndex: "estimatedAmount", render: money },
    { title: "Hóa đơn", dataIndex: "isInvoiced", render: (v) => <Tag color={v ? "success" : "default"}>{v ? "Đã lập" : "Chưa lập"}</Tag> },
    {
      title: "", align: "right", width: 110,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} disabled={r.isInvoiced} onClick={() => openModal(r)} />
          <Popconfirm title="Xóa chỉ số này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(r)}>
            <Button size="small" danger icon={<DeleteOutlined />} disabled={r.isInvoiced} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Select allowClear placeholder="Tất cả khu trọ" style={{ width: 200 }}
          options={properties.map((p) => ({ value: p.propertyId, label: p.propertyName }))}
          onChange={(v) => setFilters((f) => ({ ...f, propertyId: v }))} />
        <DatePicker picker="month" format="MM/YYYY" defaultValue={dayjs()} placeholder="Tháng"
          onChange={(d) => setFilters((f) => ({ ...f, month: d ? d.format("YYYY-MM") : undefined }))} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Nhập chỉ số</Button>
      </Space>
      <Table rowKey="readingId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      <Modal title={editing ? "Sửa chỉ số" : "Nhập chỉ số điện nước"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="roomId" label="Phòng" rules={[{ required: true, message: "Chọn phòng" }]}>
            <Select showSearch optionFilterProp="label" disabled={!!editing}
              options={rooms.map((r) => ({ value: r.roomId, label: `${r.propertyName} - ${r.roomName}` }))} />
          </Form.Item>
          <Form.Item name="serviceId" label="Dịch vụ" rules={[{ required: true, message: "Chọn dịch vụ" }]}>
            <Select options={serviceOptions} placeholder="Chọn phòng trước" />
          </Form.Item>
          <Form.Item name="month" label="Kỳ (tháng)" rules={[{ required: true, message: "Chọn tháng" }]}>
            <DatePicker picker="month" format="MM/YYYY" allowClear={false} />
          </Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="previousReading" label="Chỉ số cũ"><InputNumber min={0} style={{ width: 160 }} /></Form.Item>
            <Form.Item name="currentReading" label="Chỉ số mới" rules={[{ required: true, message: "Nhập chỉ số mới" }]}><InputNumber min={0} style={{ width: 160 }} /></Form.Item>
          </Space>
          <Form.Item name="note" label="Ghi chú"><Input maxLength={300} /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export default function Utilities() {
  const [properties] = useLoad(() => propertyApi.list(), []);
  return (
    <div>
      <PageHeader title="Điện nước & dịch vụ" description="Nhập chỉ số hàng tháng và cấu hình đơn giá dịch vụ." />
      <Card>
        <Tabs items={[
          { key: "readings", label: "Chỉ số điện nước", children: <ReadingsTab properties={properties} /> },
          { key: "services", label: "Dịch vụ & đơn giá", children: <ServicesTab properties={properties} /> },
        ]} />
      </Card>
    </div>
  );
}
