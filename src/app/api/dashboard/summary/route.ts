import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { getCached, setCached } from "@/lib/cache";
import { getDashboardSummary } from "@/services/dashboard-service";

const CACHE_TTL_MS = 60_000;

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const cacheKey = `dashboard:${session.organization.id}`;
    const cached = getCached<Awaited<ReturnType<typeof getDashboardSummary>>>(cacheKey);
    if (cached) return ok(cached);

    const summary = await getDashboardSummary(session.organization.id);
    setCached(cacheKey, summary, CACHE_TTL_MS);
    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
