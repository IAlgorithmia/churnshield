import { prisma } from "@/lib/prisma";

export async function getLatestScoringRunId(organizationId: string) {
  const run = await prisma.scoringRun.findFirst({
    where: { organizationId },
    orderBy: { scoredAt: "desc" },
    select: { id: true }
  });
  return run?.id ?? null;
}

export async function getLatestScoringRun(organizationId: string) {
  return prisma.scoringRun.findFirst({
    where: { organizationId },
    orderBy: { scoredAt: "desc" },
    include: {
      modelVersion: true,
      dataset: true
    }
  });
}
