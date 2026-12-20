import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { getCustomerDetail } from "@/services/customer-service";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession(request);
    const { id } = await context.params;
    return ok(await getCustomerDetail(session.organization.id, id));
  } catch (error) {
    return fail(error);
  }
}
