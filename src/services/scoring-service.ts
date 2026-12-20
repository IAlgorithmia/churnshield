import type { FeatureSnapshot, RiskTier } from "@prisma/client";

export function riskTier(probability: number): RiskTier {
  if (probability >= 0.8) return "critical";
  if (probability >= 0.6) return "high";
  if (probability >= 0.35) return "medium";
  return "low";
}

export function churnProbability(snapshot: Pick<FeatureSnapshot, "usageDeltaPct" | "supportTickets30d" | "nps" | "tenureMonths" | "paymentFailures90d">) {
  const usageRisk = Math.max(0, -snapshot.usageDeltaPct) / 55;
  const ticketRisk = Math.min(1, snapshot.supportTickets30d / 12);
  const npsRisk = snapshot.nps == null ? 0.35 : Math.max(0, 60 - snapshot.nps) / 80;
  const tenureStability = Math.min(0.18, snapshot.tenureMonths / 180);
  const billingRisk = Math.min(1, snapshot.paymentFailures90d / 3);
  const raw = 0.16 + usageRisk * 0.34 + ticketRisk * 0.2 + npsRisk * 0.14 + billingRisk * 0.18 - tenureStability;
  return Math.max(0.04, Math.min(0.96, Number(raw.toFixed(2))));
}

export function explanationSummaries(snapshot: FeatureSnapshot) {
  return [
    {
      feature: "usage_delta_pct",
      direction: snapshot.usageDeltaPct < 0 ? ("increases_risk" as const) : ("reduces_risk" as const),
      magnitude: Math.min(1, Math.abs(snapshot.usageDeltaPct) / 55),
      summary:
        snapshot.usageDeltaPct < 0
          ? `Usage fell ${Math.abs(snapshot.usageDeltaPct)}% month over month.`
          : `Usage rose ${snapshot.usageDeltaPct}% month over month.`
    },
    {
      feature: "support_tickets_30d",
      direction: snapshot.supportTickets30d > 4 ? ("increases_risk" as const) : ("reduces_risk" as const),
      magnitude: Math.min(1, snapshot.supportTickets30d / 12),
      summary:
        snapshot.supportTickets30d > 4
          ? `${snapshot.supportTickets30d} support tickets were opened in the last 30 days.`
          : "Support pressure is low this month."
    },
    {
      feature: "payment_failures_90d",
      direction: snapshot.paymentFailures90d > 0 ? ("increases_risk" as const) : ("reduces_risk" as const),
      magnitude: Math.min(1, snapshot.paymentFailures90d / 3),
      summary:
        snapshot.paymentFailures90d > 0
          ? `${snapshot.paymentFailures90d} payment failures appeared in the last 90 days.`
          : "No recent payment failures."
    }
  ];
}

export function crossSellScore(input: { churnProbability: number; usageDeltaPct: number; tenureMonths: number; paymentFailures90d: number }) {
  if (input.churnProbability >= 0.8) return 0.22;
  const score = 0.34 + Math.max(0, input.usageDeltaPct) / 100 + input.tenureMonths / 72 - input.paymentFailures90d * 0.1;
  return Math.max(0.08, Math.min(0.94, Number(score.toFixed(2))));
}
