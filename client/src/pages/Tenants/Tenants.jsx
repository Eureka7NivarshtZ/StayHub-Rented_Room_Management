import { useState } from "react";
import { Button, Card, DatePicker, Form, Input, Modal, Popconfirm, Space, Table, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import PageHeader from "../../components/common/PageHeader";
import useLoad from "../../hooks/useLoad";
import { tenantApi } from "../../services/stayhubService";
import { errMsg, fmtDate } from "../../utils/format";

export default function Tenants() {
  const [q, setQ] = useState("");
  const [rows, loading, reload] = useLoad(() => tenantApi.list({ q: q || undefined }), [q]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec) form.setFieldsValue({ ...rec, dateOfBirth: rec.dateOfBirth ? dayjs(rec.dateOfBirth) : null });
    setOpen(true);
  }
  async function submit(values) {
    setSaving(true);
    const body = { ...values, dateOfBirth: values.dateOfBirth ? values.dateOfBirth.format("YYYY-MM-DD") : null };
    try {
      const res = editing ? await tenantApi.update(editing.tenantId, body) : await tenantApi.create(body);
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
      message.success((await tenantApi.remove(rec.tenantId)).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }

  const columns = [
    { title: "Họ tên", dataIndex: "fullName", render: (v) => <b>{v}</b> },
    { title: "Điện thoại", dataIndex: "phone", render: (v) => v || "—" },
    { title: "CCCD/CMND", dataIndex: "idNumber", render: (v) => v || "—" },
    { title: "Ngày sinh", dataIndex: "dateOfBirth", render: fmtDate },
    { title: "Đang thuê", dataIndex: "currentRoom", render: (v) => v || "—" },
    {
      title: "", align: "right", width: 110,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(rec)} />
          <Popconfirm title="Xóa người thuê này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(rec)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Người thuê" description="Quản lý thông tin khách thuê trọ."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Thêm người thuê</Button>} />
      <Card>
        <Input.Search allowClear placeholder="Tìm theo tên, SĐT, CCCD" style={{ width: 280, marginBottom: 16 }} onSearch={setQ} />
        <Table rowKey="tenantId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: true }} />
      </Card>
      <Modal title={editing ? "Sửa người thuê" : "Thêm người thuê"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, message: "Nhập họ tên" }]}><Input maxLength={150} /></Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="phone" label="Điện thoại"><Input maxLength={20} /></Form.Item>
            <Form.Item name="email" label="Email" rules={[{ type: "email", message: "Email không hợp lệ" }]}><Input maxLength={190} /></Form.Item>
          </Space>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="idNumber" label="CCCD/CMND"><Input maxLength={30} /></Form.Item>
            <Form.Item name="dateOfBirth" label="Ngày sinh"><DatePicker format="DD/MM/YYYY" /></Form.Item>
          </Space>
          <Form.Item name="permanentAddress" label="Địa chỉ thường trú"><Input maxLength={300} /></Form.Item>
          <Form.Item name="note" label="Ghi chú"><Input.TextArea rows={2} maxLength={500} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
