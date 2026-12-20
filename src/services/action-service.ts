import type { ActionStatus, ActionType } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { invalidateCache } from "@/lib/cache";
import { findAction, listActions as listActionsRepo } from "@/repositories/action-repository";
import { findCustomer, findUser } from "@/repositories/customer-repository";
import { writeAuditEvent } from "@/services/audit-service";

export type ActionListFilters = {
  status?: ActionStatus;
  ownerId?: string;
  type?: ActionType;
};

export async function listActions(organizationId: string, filters: ActionListFilters = {}) {
  return listActionsRepo(organizationId, filters);
}

export async function createAction(input: {
  organizationId: string;
  actorId: string;
  customerId: string;
  ownerId: string;
  type: ActionType;
  title: string;
  dueDate?: Date;
}) {
  const customer = await findCustomer(input.organizationId, input.customerId);
  const owner = await findUser(input.organizationId, input.ownerId);
  if (!customer || !owner) throw Object.assign(new Error("Customer or owner not found"), { status: 404 });

  const action = await prisma.action.create({
    data: {
      id: `action-${randomUUID()}`,
      organizationId: input.organizationId,
      customerId: input.customerId,
      ownerId: input.ownerId,
      type: input.type,
      status: "open",
      title: input.title,
      dueDate: input.dueDate
    },
    include: { owner: true }
  });

  await writeAuditEvent({
    organizationId: input.organizationId,
    actorId: input.actorId,
    eventType: "action_created",
    entityType: "action",
    entityId: action.id,
    metadata: { customerId: input.customerId, type: input.type }
  });

  invalidateCache(`dashboard:${input.organizationId}`);

  return action;
}

export async function updateActionStatus(input: {
  organizationId: string;
  actorId: string;
  actorRole: string;
  actionId: string;
  status: ActionStatus;
  outcome?: string;
}) {
  const action = await findAction(input.organizationId, input.actionId);
  if (!action) throw Object.assign(new Error("Action not found"), { status: 404 });

  const canUpdate =
    input.actorRole === "admin" ||
    input.actorRole === "revenue_leader" ||
    action.ownerId === input.actorId;

  if (!canUpdate) {
    throw Object.assign(new Error("You do not have permission to update this action."), { status: 403 });
  }

  if (input.status === "complete" && !input.outcome) {
    throw Object.assign(new Error("Outcome is required when completing an action."), { status: 400 });
  }

  const updated = await prisma.action.update({
    where: { id: input.actionId },
    data: { status: input.status, outcome: input.outcome },
    include: { owner: true, customer: true }
  });

  await writeAuditEvent({
    organizationId: input.organizationId,
    actorId: input.actorId,
    eventType: "action_updated",
    entityType: "action",
    entityId: input.actionId,
    metadata: { status: input.status }
  });

  invalidateCache(`dashboard:${input.organizationId}`);

  return updated;
}
