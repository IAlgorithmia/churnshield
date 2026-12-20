import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

export async function writeAuditEvent(input: {
  organizationId: string;
  actorId?: string;
  eventType: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  return prisma.auditEvent.create({
    data: {
      id: `audit-${randomUUID()}`,
      organizationId: input.organizationId,
      actorId: input.actorId,
      eventType: input.eventType,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: JSON.stringify(input.metadata ?? {})
    }
  });
}
