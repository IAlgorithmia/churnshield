import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const runId = request.nextUrl.searchParams.get("runId");

    if (!runId) {
      throw Object.assign(new Error("runId is required."), { status: 400 });
    }

    const run = await prisma.retrainingRun.findFirst({
      where: {
        id: runId,
        organizationId: session.organization.id
      },
      include: {
        modelVersion: true
      }
    });

    if (!run) {
      throw Object.assign(new Error("Retraining run not found."), { status: 404 });
    }

    return ok({ run });
  } catch (error) {
    return fail(error);
  }
}
