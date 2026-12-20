import { describe, expect, it } from "vitest";
import { churnProbability, crossSellScore, riskTier } from "@/services/scoring-service";

describe("scoring-service", () => {
  it("assigns critical risk to strong churn signals", () => {
    const probability = churnProbability({
      usageDeltaPct: -48,
      supportTickets30d: 11,
      nps: 12,
      tenureMonths: 6,
      paymentFailures90d: 2
    });

    expect(probability).toBeGreaterThanOrEqual(0.8);
    expect(riskTier(probability)).toBe("critical");
  });

  it("suppresses cross-sell when churn risk is critical", () => {
    expect(
      crossSellScore({
        churnProbability: 0.86,
        usageDeltaPct: 32,
        tenureMonths: 30,
        paymentFailures90d: 0
      })
    ).toBe(0.22);
  });
});
