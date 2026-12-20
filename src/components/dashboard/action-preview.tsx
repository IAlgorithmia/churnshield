import Link from "next/link";
import { titleize } from "@/lib/format";

export function ActionPreview({
  actions
}: {
  actions: Array<{
    id: string;
    title: string;
    type: string;
    customer: { id: string; name: string };
    owner: { name: string };
  }>;
}) {
  if (!actions.length) {
    return <p className="muted">No open actions. Your future self is suspiciously relaxed.</p>;
  }

  return (
    <div className="grid" style={{ gap: 10 }}>
      {actions.map((action) => (
        <div className="driver-card" key={action.id}>
          <span className={`badge ${action.type === "save" ? "critical" : "good"}`} style={{ fontSize: 9 }}>
            {titleize(action.type)}
          </span>
          <strong>{action.title}</strong>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
            <Link href={`/customers/${action.customer.id}`}>{action.customer.name}</Link> · {action.owner.name}
          </p>
        </div>
      ))}
    </div>
  );
}
