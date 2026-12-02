export default function PageHeader({ title, description, extra }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
      <div>
        <h1 className="page-heading">{title}</h1>
        <p className="page-description" style={{ margin: 0 }}>{description}</p>
      </div>
      <div>{extra}</div>
    </div>
  );
}
