import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";

describe("database connectivity", () => {
  it("connects to the seeded organization", async () => {
    const organization = await prisma.organization.findUnique({
      where: { id: "org-churnshield" }
    });

    expect(organization?.name).toBe("ChurnShield Demo Co.");
  });

  it("has tenant-scoped score data", async () => {
    const scoreCount = await prisma.score.count({
      where: { organizationId: "org-churnshield" }
    });

    expect(scoreCount).toBeGreaterThan(0);
  });
});
