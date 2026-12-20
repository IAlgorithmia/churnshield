import type { ActionStatus, ActionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ActionListFilters = {
  status?: ActionStatus;
  ownerId?: string;
  type?: ActionType;
};

export async function listActions(organizationId: string, filters: ActionListFilters = {}) {
  return prisma.action.findMany({
    where: {
      organizationId,
      status: filters.status,
      ownerId: filters.ownerId,
      type: filters.type
    },
    include: { customer: true, owner: true },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }]
  });
}

export async function findAction(organizationId: string, actionId: string) {
  return prisma.action.findFirst({
    where: { id: actionId, organizationId },
    include: { owner: true }
  });
}
