import { prisma } from "@/lib/prisma";

export async function listRetrainingRuns(organizationId: string) {
  return prisma.retrainingRun.findMany({
    where: { organizationId },
    include: { modelVersion: true },
    orderBy: { createdAt: "desc" }
  });
}

export async function findLatestModelVersion(organizationId: string) {
  return prisma.modelVersion.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "desc" }
  });
}
