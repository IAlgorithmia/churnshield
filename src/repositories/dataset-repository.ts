import { prisma } from "@/lib/prisma";

export async function listDatasets(organizationId: string) {
  return prisma.dataset.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      rowCount: true,
      createdAt: true,
      uploadedBy: { select: { name: true } }
    }
  });
}

export async function findDataset(organizationId: string, datasetId: string) {
  return prisma.dataset.findFirst({
    where: { id: datasetId, organizationId }
  });
}
