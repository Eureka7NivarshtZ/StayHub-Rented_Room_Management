import { Tag } from "antd";
export default function StatusTag({ map, value }) {
  const s = map[value];
  return <Tag color={s?.color || "default"}>{s?.label || value || "—"}</Tag>;
}
