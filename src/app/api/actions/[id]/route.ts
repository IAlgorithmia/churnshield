import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { updateActionStatus } from "@/services/action-service";

const updateActionSchema = z.object({
  status: z.enum(["open", "in_progress", "complete"]),
  outcome: z.string().optional()
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(request);
    const { id } = await context.params;
    const body = updateActionSchema.parse(await request.json());
    return ok(
      await updateActionStatus({
        organizationId: session.organization.id,
        actorId: session.user.id,
        actorRole: session.user.role,
        actionId: id,
        status: body.status,
        outcome: body.outcome
      })
    );
  } catch (error) {
    return fail(error);
  }
}
