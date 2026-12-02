import { useState } from "react";
import { Button, Card, Col, Form, Input, Row, message } from "antd";
import PageHeader from "../../components/common/PageHeader";
import { useAuth } from "../../contexts/AuthContext";
import { changePassword, updateProfile } from "../../services/authService";
import { errMsg } from "../../utils/format";

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [busyPw, setBusyPw] = useState(false);
  const [pwForm] = Form.useForm();

  async function saveProfile(v) {
    setBusy(true);
    try {
      const res = await updateProfile(v);
      updateUser(res.user);
      message.success(res.message);
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  async function savePassword(v) {
    setBusyPw(true);
    try {
      message.success((await changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword })).message);
      pwForm.resetFields();
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setBusyPw(false);
    }
  }

  return (
    <div>
      <PageHeader title="Cài đặt" description="Quản lý thông tin tài khoản chủ trọ." />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Thông tin cá nhân">
            <Form layout="vertical" initialValues={{ fullName: user?.fullName, phone: user?.phone }} onFinish={saveProfile}>
              <Form.Item label="Email"><Input value={user?.email} disabled /></Form.Item>
              <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, message: "Nhập họ tên" }]}><Input maxLength={150} /></Form.Item>
              <Form.Item name="phone" label="Số điện thoại"><Input maxLength={20} /></Form.Item>
              <Button type="primary" htmlType="submit" loading={busy}>Lưu thay đổi</Button>
            </Form>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Đổi mật khẩu">
            <Form form={pwForm} layout="vertical" onFinish={savePassword}>
              <Form.Item name="currentPassword" label="Mật khẩu hiện tại" rules={[{ required: true, message: "Nhập mật khẩu hiện tại" }]}><Input.Password /></Form.Item>
              <Form.Item name="newPassword" label="Mật khẩu mới" rules={[{ required: true, min: 6, message: "Tối thiểu 6 ký tự" }]}><Input.Password /></Form.Item>
              <Form.Item name="confirm" label="Nhập lại mật khẩu mới" dependencies={["newPassword"]}
                rules={[{ required: true, message: "Nhập lại mật khẩu" }, ({ getFieldValue }) => ({
                  validator: (_, v) => (!v || getFieldValue("newPassword") === v ? Promise.resolve() : Promise.reject(new Error("Mật khẩu nhập lại không khớp"))),
                })]}><Input.Password /></Form.Item>
              <Button type="primary" htmlType="submit" loading={busyPw}>Đổi mật khẩu</Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
