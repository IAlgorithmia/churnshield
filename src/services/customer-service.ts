import { prisma } from "@/lib/prisma";
import { getLatestScoringRunId } from "@/repositories/scoring-repository";

export type CustomerListFilters = {
  riskTier?: string;
  segment?: string;
  query?: string;
  ownerId?: string;
  page?: number;
  pageSize?: number;
};

export async function listCustomers(organizationId: string, filters: CustomerListFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const latestRunId = await getLatestScoringRunId(organizationId);

  if (!latestRunId) {
    return { items: [], page, pageSize, total: 0 };
  }

  const where = {
    organizationId,
    scoringRunId: latestRunId,
    riskTier: filters.riskTier ? (filters.riskTier as never) : undefined,
    customer: {
      segment: filters.segment ? (filters.segment as never) : undefined,
      ownerId: filters.ownerId || undefined,
      OR: filters.query
        ? [
            { name: { contains: filters.query } },
            { externalId: { contains: filters.query } }
          ]
        : undefined
    }
  };

  const [scores, total] = await Promise.all([
    prisma.score.findMany({
      where,
      include: {
        customer: { include: { owner: true } },
        recommendations: true
      },
      orderBy: { churnProbability: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    prisma.score.count({ where })
  ]);

  const items = scores.map((score) => ({
    scoreId: score.id,
    customer: score.customer,
    churnProbability: score.churnProbability,
    riskTier: score.riskTier,
    isTopRisk: score.isTopRisk,
    confidence: score.confidence,
    crossSellScore: score.recommendations[0]?.score ?? 0,
    recommendation: score.recommendations[0]?.product ?? "No recommendation"
  }));

  return { items, page, pageSize, total };
}

export async function getCustomerDetail(organizationId: string, customerId: string) {
  const latestRunId = await getLatestScoringRunId(organizationId);

  const customer = await prisma.customer.findFirst({
    where: { id: customerId, organizationId },
    include: {
      owner: true,
      snapshots: { orderBy: { snapshotMonth: "asc" } },
      actions: {
        include: { owner: true },
        orderBy: { dueDate: "asc" }
      }
    }
  });

  if (!customer) {
    throw Object.assign(new Error("Customer not found"), { status: 404 });
  }

  let latestScore = null;
  if (latestRunId) {
    latestScore = await prisma.score.findFirst({
      where: { customerId, organizationId, scoringRunId: latestRunId },
      include: {
        explanations: { orderBy: { magnitude: "desc" } },
        recommendations: true,
        scoringRun: { include: { modelVersion: true } }
      }
    });
  }

  return { ...customer, latestScore };
}
