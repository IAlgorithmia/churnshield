export function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <section className="panel metric">
      <p className="eyebrow">{label}</p>
      <div className="metric-value">{value}</div>
      <p className="muted">{detail}</p>
    </section>
  );
}
