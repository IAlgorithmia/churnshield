import Link from "next/link";
import { percent } from "@/lib/format";

export function CrossSellPanel({
  items,
  pipeline
}: {
  items: Array<{ customerId: string; customerName: string; product: string; score: number }>;
  pipeline: number;
}) {
  return (
    <div className="panel">
      <h2>Cross-sell opportunity</h2>
      <p className="muted" style={{ marginBottom: 12 }}>
        Expansion pipeline score sum: <strong>{percent(pipeline / Math.max(items.length, 1))}</strong> avg fit
      </p>
      <div className="grid" style={{ gap: 10 }}>
        {items.map((item) => (
          <div className="driver-card" key={`${item.customerId}-${item.product}`}>
            <Link href={`/customers/${item.customerId}`}>
              <strong>{item.customerName}</strong>
            </Link>
            <p style={{ margin: "4px 0 0", fontSize: 13 }}>{item.product}</p>
            <div className="score-bar" style={{ marginTop: 6 }}>
              <span style={{ width: percent(item.score) }} />
            </div>
          </div>
        ))}
        {!items.length ? <p className="muted">No expansion recommendations yet.</p> : null}
      </div>
    </div>
  );
}
