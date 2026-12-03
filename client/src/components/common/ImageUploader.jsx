import { useEffect, useRef, useState } from "react";
import { Button, Image, Spin, Tag, Upload, message } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { uploadImage } from "../../services/cloudinary";

// Dùng như một Form.Item: value = mảng link ảnh, onChange(mảng mới). Ảnh đầu tiên là ảnh bìa.
export default function ImageUploader({ value = [], onChange, max = 8 }) {
  const [uploading, setUploading] = useState(0);
  const list = useRef(value);
  useEffect(() => { list.current = value; }, [value]);

  function beforeUpload(file) {
    if (!file.type.startsWith("image/")) { message.error("Chỉ chọn file ảnh."); return Upload.LIST_IGNORE; }
    if (file.size > 5 * 1024 * 1024) { message.error("Ảnh tối đa 5MB."); return Upload.LIST_IGNORE; }
    if (list.current.length + uploading >= max) { message.warning(`Tối đa ${max} ảnh.`); return Upload.LIST_IGNORE; }
    return true;
  }
  async function customRequest({ file, onSuccess, onError }) {
    setUploading((n) => n + 1);
    try {
      const url = await uploadImage(file);
      list.current = [...list.current, url];
      onChange?.(list.current);
      onSuccess(url);
    } catch (e) {
      message.error(e.message);
      onError(e);
    } finally {
      setUploading((n) => n - 1);
    }
  }
  function remove(i) {
    list.current = list.current.filter((_, idx) => idx !== i);
    onChange?.(list.current);
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Image.PreviewGroup>
          {value.map((url, i) => (
            <div key={url} style={{ position: "relative", width: 96, height: 96 }}>
              <Image src={url} width={96} height={96} style={{ objectFit: "cover", borderRadius: 8 }} />
              {i === 0 && <Tag color="blue" style={{ position: "absolute", left: 4, top: 4, margin: 0 }}>Ảnh bìa</Tag>}
              <Button size="small" danger shape="circle" icon={<DeleteOutlined />}
                style={{ position: "absolute", right: 4, bottom: 4 }} onClick={() => remove(i)} />
            </div>
          ))}
        </Image.PreviewGroup>
        {value.length + uploading < max && (
          <Upload accept="image/*" multiple showUploadList={false} beforeUpload={beforeUpload} customRequest={customRequest}>
            <div style={{ width: 96, height: 96, border: "1px dashed #d0d5dd", borderRadius: 8, display: "flex",
              flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#667085" }}>
              {uploading ? <Spin /> : <PlusOutlined />}
              <div style={{ marginTop: 4, fontSize: 12 }}>{uploading ? "Đang tải" : "Tải ảnh"}</div>
            </div>
          </Upload>
        )}
      </div>
      <div style={{ color: "#98a2b3", fontSize: 12, marginTop: 6 }}>
        Tối đa {max} ảnh, mỗi ảnh ≤ 5MB. Ảnh đầu tiên là ảnh bìa.
      </div>
    </div>
  );
}
