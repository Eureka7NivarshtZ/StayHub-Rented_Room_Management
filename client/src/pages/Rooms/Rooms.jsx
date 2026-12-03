import { useState } from "react";
import { Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../components/common/PageHeader";
import StatusTag from "../../components/common/StatusTag";
import MoneyInput from "../../components/common/MoneyInput";
import ImageUploader from "../../components/common/ImageUploader";
import useLoad from "../../hooks/useLoad";
import { propertyApi, roomApi } from "../../services/stayhubService";
import { errMsg, fmtDate, money, OPERATIONAL, ROOM_STATUS, toOptions } from "../../utils/format";

export default function Rooms() {
  const [filters, setFilters] = useState({});
  const [properties] = useLoad(() => propertyApi.list(), []);
  const [rows, loading, reload] = useLoad(() => roomApi.list(filters), [filters]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec) form.setFieldsValue({ ...rec, isListed: !!rec.isListed, imageUrls: rec.images || [] });
    else form.setFieldsValue({ propertyId: filters.propertyId, operationalStatus: "active", isListed: false, imageUrls: [] });
    setOpen(true);
  }
  async function submit(values) {
    setSaving(true);
    try {
      const res = editing ? await roomApi.update(editing.roomId, values) : await roomApi.create(values);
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
      message.success((await roomApi.remove(rec.roomId)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  const columns = [
    { title: "Phòng", dataIndex: "roomName", render: (v, r) => <b>{v}</b> },
    { title: "Khu trọ", dataIndex: "propertyName" },
    { title: "Giá niêm yết", dataIndex: "listedRent", render: money },
    { title: "Trạng thái", dataIndex: "displayRoomStatus", render: (v) => <StatusTag map={ROOM_STATUS} value={v} /> },
    { title: "Người thuê", dataIndex: "tenantName", render: (v, r) => (v ? `${v}${r.tenantPhone ? ` · ${r.tenantPhone}` : ""}` : "—") },
    { title: "Hết hạn HĐ", dataIndex: "endDate", render: (v, r) => (r.contractId ? (v ? fmtDate(v) : "Không thời hạn") : "—") },
    { title: "Đăng công khai", dataIndex: "isListed", render: (v) => (v ? <Tag color="blue">Đang đăng</Tag> : <Tag>Không</Tag>) },
    { title: "Công nợ", dataIndex: "outstandingDebt", render: (v) => (v > 0 ? <span style={{ color: "#cf1322" }}>{money(v)}</span> : "—") },
    {
      title: "",
      align: "right",
      width: 110,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(rec)} />
          <Popconfirm title="Xóa phòng này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(rec)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];
  const propOptions = properties.map((p) => ({ value: p.propertyId, label: p.propertyName }));

  return (
    <div>
      <PageHeader
        title="Quản lý phòng"
        description="Theo dõi tình trạng, hợp đồng và công nợ của từng phòng."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()} disabled={!properties.length}>Thêm phòng</Button>}
      />
      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select allowClear placeholder="Tất cả khu trọ" style={{ width: 200 }} options={propOptions}
            onChange={(v) => setFilters((f) => ({ ...f, propertyId: v }))} />
          <Select allowClear placeholder="Tất cả trạng thái" style={{ width: 180 }} options={toOptions(ROOM_STATUS)}
            onChange={(v) => setFilters((f) => ({ ...f, status: v }))} />
          <Input.Search allowClear placeholder="Tìm tên phòng" style={{ width: 200 }}
            onSearch={(v) => setFilters((f) => ({ ...f, q: v || undefined }))} />
        </Space>
        {!properties.length && <p>Bạn cần <a href="/properties">thêm khu trọ</a> trước khi thêm phòng.</p>}
        <Table rowKey="roomId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      </Card>
      <Modal title={editing ? "Sửa phòng" : "Thêm phòng"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="propertyId" label="Khu trọ" rules={[{ required: true, message: "Chọn khu trọ" }]}>
            <Select options={propOptions} disabled={!!editing} />
          </Form.Item>
          <Form.Item name="roomName" label="Tên phòng" rules={[{ required: true, message: "Nhập tên phòng" }]}>
            <Input maxLength={50} placeholder="VD: P.101" />
          </Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="floor" label="Tầng"><InputNumber style={{ width: 110 }} /></Form.Item>
            <Form.Item name="area" label="Diện tích (m²)"><InputNumber min={0} style={{ width: 140 }} /></Form.Item>
            <Form.Item name="maxOccupants" label="Số người tối đa"><InputNumber min={1} style={{ width: 140 }} /></Form.Item>
          </Space>
          <Form.Item name="listedRent" label="Giá thuê niêm yết"><MoneyInput /></Form.Item>
          <Form.Item name="defaultDeposit" label="Tiền cọc mặc định"><MoneyInput /></Form.Item>
          <Form.Item name="operationalStatus" label="Trạng thái vận hành"><Select options={OPERATIONAL} /></Form.Item>
          <Form.Item name="note" label="Mô tả / ghi chú"><Input.TextArea rows={2} maxLength={500} /></Form.Item>
          <Form.Item name="imageUrls" label="Ảnh phòng"><ImageUploader /></Form.Item>
          <Form.Item name="isListed" label="Đăng công khai cho người thuê tìm" valuePropName="checked"
            extra="Cần: khu trọ đã chọn phường, giá thuê > 0 và ít nhất 1 ảnh. Phòng đang có hợp đồng sẽ tự ẩn khỏi trang người thuê.">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
