import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { listRetrainingRuns } from "@/services/retraining-service";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    return ok({ runs: await listRetrainingRuns(session.organization.id) });
  } catch (error) {
    return fail(error);
  }
}
