import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { createAction, listActions } from "@/services/action-service";

const createActionSchema = z.object({
  customerId: z.string(),
  ownerId: z.string(),
  type: z.enum(["save", "cross_sell", "research"]),
  title: z.string().min(3),
  dueDate: z.string().datetime().optional()
});

const querySchema = z.object({
  status: z.enum(["open", "in_progress", "complete"]).optional(),
  ownerId: z.string().optional(),
  type: z.enum(["save", "cross_sell", "research"]).optional()
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const parsed = querySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    const filters = { ...parsed };

    if (session.user.role === "csm" && !filters.ownerId) {
      filters.ownerId = session.user.id;
    }

    return ok({ items: await listActions(session.organization.id, filters) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    const body = createActionSchema.parse(await request.json());
    const action = await createAction({
      organizationId: session.organization.id,
      actorId: session.user.id,
      ...body,
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined
    });
    return ok(action, 201);
  } catch (error) {
    return fail(error);
  }
}
