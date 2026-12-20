import { prisma } from "@/lib/prisma";
import { healthFail, ok } from "@/lib/api-response";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ ok: true, database: "connected", timestamp: new Date().toISOString() });
  } catch (error) {
    console.error("Healthcheck failed", error);
    return healthFail();
  }
}
