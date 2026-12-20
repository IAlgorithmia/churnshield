import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { listDatasets } from "@/services/dataset-service";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const datasets = await listDatasets(session.organization.id);
    return ok({ items: datasets });
  } catch (error) {
    return fail(error);
  }
}
