import { InputNumber } from "antd";
export default function MoneyInput(props) {
  return (
    <InputNumber
      style={{ width: "100%" }}
      min={0}
      step={1000}
      addonAfter="₫"
      formatter={(v) => `${v ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
      parser={(v) => (v ? v.replace(/,/g, "") : "")}
      {...props}
    />
  );
}
