import { useState } from "react";
import { useEffect } from "react";
import { Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Table, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../components/common/PageHeader";
import useLoad from "../../hooks/useLoad";
import { propertyApi, publicApi } from "../../services/stayhubService";
import { errMsg } from "../../utils/format";

export default function Properties() {
  const [rows, loading, reload] = useLoad(() => propertyApi.list(), []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [areas, setAreas] = useState({ district: "", wards: [] });
  const [form] = Form.useForm();
  useEffect(() => { publicApi.areas().then((r) => setAreas(r.data)).catch(() => {}); }, []);

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec) form.setFieldsValue(rec);
    setOpen(true);
  }
  async function submit(values) {
    setSaving(true);
    try {
      const res = editing ? await propertyApi.update(editing.propertyId, values) : await propertyApi.create(values);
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
      message.success((await propertyApi.remove(rec.propertyId)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  const columns = [
    { title: "Tên khu trọ", dataIndex: "propertyName", render: (v) => <b>{v}</b> },
    { title: "Địa chỉ", dataIndex: "address", render: (v) => v || "—" },
    { title: "Phường", dataIndex: "ward", render: (v, r) => (v ? `${v}, ${r.district}` : <span style={{ color: "#cf1322" }}>Chưa chọn</span>) },
    { title: "Số phòng", dataIndex: "roomCount", align: "center" },
    {
      title: "", align: "right", width: 120,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(rec)} />
          <Popconfirm title="Xóa khu trọ này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(rec)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Khu trọ" description="Quản lý các khu trọ của bạn."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Thêm khu trọ</Button>} />
      <Card>
        <Table rowKey="propertyId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      </Card>
      <Modal title={editing ? "Sửa khu trọ" : "Thêm khu trọ"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="propertyName" label="Tên khu trọ" rules={[{ required: true, message: "Vui lòng nhập tên khu trọ" }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item name="address" label="Địa chỉ (số nhà, đường)"><Input maxLength={300} /></Form.Item>
          <Form.Item name="ward" label={`Phường (${areas.district})`} extra="Cần chọn phường để đăng phòng công khai cho người thuê.">
            <Select allowClear placeholder="Chọn phường" options={areas.wards.map((w) => ({ value: w, label: w }))} />
          </Form.Item>
          <Form.Item name="description" label="Mô tả"><Input.TextArea rows={3} maxLength={500} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
