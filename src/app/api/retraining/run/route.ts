import type { NextRequest } from "next/server";
import { assertRole, getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { runRetraining } from "@/services/retraining-service";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    assertRole(session, ["admin", "data_scientist"]);

    const limitKey = rateLimitKey(session.organization.id, "retraining");
    if (!checkRateLimit(limitKey, 5, 60 * 60 * 1000)) {
      throw Object.assign(new Error("Retraining rate limit exceeded. Try again later."), { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    return ok(await runRetraining(session.organization.id, session.user.id, body), 202);
  } catch (error) {
    return fail(error);
  }
}
