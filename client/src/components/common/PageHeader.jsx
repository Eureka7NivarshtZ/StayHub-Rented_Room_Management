export default function PageHeader({ title, description, extra }) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-heading">{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {extra && <div>{extra}</div>}
    </div>
  );
}
