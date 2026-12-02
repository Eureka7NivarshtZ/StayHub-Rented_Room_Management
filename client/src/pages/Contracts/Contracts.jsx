import { useState } from "react";
import { Button, Card, DatePicker, Form, InputNumber, Input, Modal, Popconfirm, Select, Space, Table, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import PageHeader from "../../components/common/PageHeader";
import StatusTag from "../../components/common/StatusTag";
import MoneyInput from "../../components/common/MoneyInput";
import useLoad from "../../hooks/useLoad";
import { contractApi, propertyApi, roomApi, tenantApi } from "../../services/stayhubService";
import { CONTRACT_STATUS, errMsg, fmtDate, money, toOptions } from "../../utils/format";

const D = "YYYY-MM-DD";

export default function Contracts() {
  const [filters, setFilters] = useState({});
  const [properties] = useLoad(() => propertyApi.list(), []);
  const [rooms] = useLoad(() => roomApi.list(), []);
  const [tenants] = useLoad(() => tenantApi.list(), []);
  const [rows, loading, reload] = useLoad(() => contractApi.list(filters), [filters]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState(null);
  const [endDate, setEndDate] = useState(dayjs());
  const [form] = Form.useForm();

  function openModal(rec) {
    setEditing(rec || null);
    form.resetFields();
    if (rec)
      form.setFieldsValue({
        ...rec,
        startDate: dayjs(rec.startDate),
        endDate: rec.endDate ? dayjs(rec.endDate) : null,
      });
    else form.setFieldsValue({ status: "active", billingCycleMonths: 1, startDate: dayjs() });
    setOpen(true);
  }
  function onRoomChange(roomId) {
    const r = rooms.find((x) => x.roomId === roomId);
    if (r) form.setFieldsValue({ rentAmount: r.listedRent, depositAmount: r.defaultDeposit });
  }
  async function submit(v) {
    setSaving(true);
    const body = {
      ...v,
      startDate: v.startDate.format(D),
      endDate: v.endDate ? v.endDate.format(D) : null,
    };
    try {
      const res = editing ? await contractApi.update(editing.contractId, body) : await contractApi.create(body);
      message.success(res.message);
      setOpen(false);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  }
  async function act(fn) {
    try {
      message.success((await fn()).message);
      reload();
    } catch (e) {
      message.error(errMsg(e));
    }
  }
  async function confirmEnd() {
    await act(() => contractApi.terminate(ending.contractId, { terminationDate: endDate.format(D) }));
    setEnding(null);
  }

  const columns = [
    { title: "Phòng", render: (_, r) => <span><b>{r.roomName}</b><br /><small>{r.propertyName}</small></span> },
    { title: "Người thuê", dataIndex: "tenantName" },
    { title: "Thời hạn", render: (_, r) => `${fmtDate(r.startDate)} → ${r.endDate ? fmtDate(r.endDate) : "không thời hạn"}` },
    { title: "Tiền thuê", dataIndex: "rentAmount", render: money },
    { title: "Tiền cọc", dataIndex: "depositAmount", render: money },
    { title: "Chu kỳ thu", dataIndex: "billingCycleMonths", render: (v) => `${v} tháng` },
    { title: "Công nợ", dataIndex: "outstandingDebt", render: (v) => (v > 0 ? <span style={{ color: "#cf1322" }}>{money(v)}</span> : "—") },
    { title: "Trạng thái", dataIndex: "displayStatus", render: (v) => <StatusTag map={CONTRACT_STATUS} value={v} /> },
    {
      title: "", align: "right", fixed: "right",
      render: (_, r) => (
        <Space wrap>
          {["holding", "active"].includes(r.status) && <Button size="small" onClick={() => openModal(r)}>Sửa</Button>}
          {r.status === "holding" && <Button size="small" type="primary" onClick={() => act(() => contractApi.activate(r.contractId))}>Nhận phòng</Button>}
          {r.status === "active" && <Button size="small" danger onClick={() => { setEnding(r); setEndDate(dayjs()); }}>Kết thúc</Button>}
          {r.status === "holding" && (
            <Popconfirm title="Hủy hợp đồng giữ chỗ này?" okText="Hủy HĐ" cancelText="Đóng" onConfirm={() => act(() => contractApi.cancel(r.contractId))}>
              <Button size="small" danger>Hủy</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const roomOptions = rooms
    .filter((r) => r.operationalStatus === "active")
    .map((r) => ({ value: r.roomId, label: `${r.propertyName} - ${r.roomName}` }));
  const tenantOptions = tenants.map((t) => ({ value: t.tenantId, label: `${t.fullName}${t.phone ? ` (${t.phone})` : ""}` }));

  return (
    <div>
      <PageHeader title="Hợp đồng" description="Lập và theo dõi hợp đồng thuê phòng."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>Lập hợp đồng</Button>} />
      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select allowClear placeholder="Tất cả khu trọ" style={{ width: 200 }}
            options={properties.map((p) => ({ value: p.propertyId, label: p.propertyName }))}
            onChange={(v) => setFilters((f) => ({ ...f, propertyId: v }))} />
          <Select allowClear placeholder="Tất cả trạng thái" style={{ width: 180 }} options={toOptions(CONTRACT_STATUS)}
            onChange={(v) => setFilters((f) => ({ ...f, status: v }))} />
        </Space>
        <Table rowKey="contractId" columns={columns} dataSource={rows} loading={loading} scroll={{ x: 1100 }} />
      </Card>

      <Modal title={editing ? "Sửa hợp đồng" : "Lập hợp đồng"} open={open} onCancel={() => setOpen(false)}
        onOk={() => form.submit()} confirmLoading={saving} okText="Lưu" cancelText="Hủy" forceRender>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="roomId" label="Phòng" rules={[{ required: true, message: "Chọn phòng" }]}>
            <Select showSearch optionFilterProp="label" options={roomOptions} disabled={!!editing} onChange={onRoomChange} />
          </Form.Item>
          <Form.Item name="tenantId" label="Người thuê" rules={[{ required: true, message: "Chọn người thuê" }]}>
            <Select showSearch optionFilterProp="label" options={tenantOptions} disabled={!!editing} />
          </Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="startDate" label="Ngày bắt đầu" rules={[{ required: true, message: "Chọn ngày" }]}><DatePicker format="DD/MM/YYYY" /></Form.Item>
            <Form.Item name="endDate" label="Ngày kết thúc (tùy chọn)"><DatePicker format="DD/MM/YYYY" /></Form.Item>
          </Space>
          <Form.Item name="rentAmount" label="Tiền thuê / tháng" rules={[{ required: true, message: "Nhập tiền thuê" }]}><MoneyInput /></Form.Item>
          <Form.Item name="depositAmount" label="Tiền cọc"><MoneyInput /></Form.Item>
          <Space style={{ display: "flex" }} align="start">
            <Form.Item name="billingCycleMonths" label="Chu kỳ thu (tháng)"><InputNumber min={1} max={12} /></Form.Item>
            {!editing && (
              <Form.Item name="status" label="Trạng thái ban đầu" style={{ minWidth: 200 }}>
                <Select options={[{ value: "active", label: "Đang thuê" }, { value: "holding", label: "Giữ chỗ / đặt cọc" }]} />
              </Form.Item>
            )}
          </Space>
          <Form.Item name="note" label="Ghi chú"><Input.TextArea rows={2} maxLength={500} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Kết thúc hợp đồng" open={!!ending} onCancel={() => setEnding(null)} onOk={confirmEnd} okText="Kết thúc HĐ" okButtonProps={{ danger: true }} cancelText="Đóng">
        <p>{ending && `${ending.propertyName} - ${ending.roomName} · ${ending.tenantName}`}</p>
        {ending?.outstandingDebt > 0 && <p style={{ color: "#cf1322" }}>Còn công nợ {money(ending.outstandingDebt)} chưa thu.</p>}
        <DatePicker value={endDate} onChange={(d) => d && setEndDate(d)} format="DD/MM/YYYY" allowClear={false} />
      </Modal>
    </div>
  );
}
