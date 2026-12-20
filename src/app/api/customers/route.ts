import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { listCustomers } from "@/services/customer-service";

const querySchema = z.object({
  riskTier: z.string().optional(),
  segment: z.string().optional(),
  query: z.string().optional(),
  ownerId: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const parsed = querySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    const result = await listCustomers(session.organization.id, parsed);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
