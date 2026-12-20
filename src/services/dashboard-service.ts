import { prisma } from "@/lib/prisma";

export async function getDashboardSummary(organizationId: string) {
  const latestRun = await prisma.scoringRun.findFirst({
    where: { organizationId },
    orderBy: { scoredAt: "desc" },
    include: {
      scores: {
        include: {
          customer: true,
          recommendations: true
        }
      }
    }
  });

  const retraining = await prisma.retrainingRun.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "desc" }
  });

  const openActions = await prisma.action.count({ where: { organizationId, status: { not: "complete" } } });
  const actionPreview = await prisma.action.findMany({
    where: { organizationId, status: { not: "complete" } },
    include: { customer: true, owner: true },
    orderBy: { dueDate: "asc" },
    take: 5
  });
  const scores = latestRun?.scores ?? [];
  const topRisk = scores.filter((score) => score.isTopRisk);
  const averageRisk = scores.length ? scores.reduce((sum, score) => sum + score.churnProbability, 0) / scores.length : 0;
  const expansionPipeline = scores.flatMap((score) => score.recommendations).reduce((sum, rec) => sum + rec.score, 0);
  const topExpansion = scores
    .flatMap((score) =>
      score.recommendations.map((rec) => ({
        customerId: score.customer.id,
        customerName: score.customer.name,
        product: rec.product,
        score: rec.score
      }))
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    latestRun,
    metrics: {
      trackedCustomers: scores.length,
      averageRisk,
      topRiskCount: topRisk.length,
      openActions,
      expansionPipeline,
      churnReductionTarget: 0.2,
      crossSellLiftTarget: 0.15
    },
    topRisk: topRisk
      .sort((a, b) => b.churnProbability - a.churnProbability)
      .slice(0, 5)
      .map((score) => ({
        id: score.customer.id,
        name: score.customer.name,
        segment: score.customer.segment,
        mrr: score.customer.mrr,
        churnProbability: score.churnProbability,
        riskTier: score.riskTier
      })),
    topExpansion,
    actionPreview,
    retraining
  };
}
