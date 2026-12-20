import { titleize } from "@/lib/format";

export function RiskBadge({ tier }: { tier: string }) {
  return <span className={`badge ${tier}`}>{titleize(tier)}</span>;
}
