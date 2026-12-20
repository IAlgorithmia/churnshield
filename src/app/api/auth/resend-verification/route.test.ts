import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { POST } from "@/app/api/auth/resend-verification/route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() }
  }
}));

vi.mock("@/lib/email-verification", () => ({
  createEmailVerificationToken: vi.fn()
}));

vi.mock("@/lib/email", () => ({
  sendVerificationEmail: vi.fn()
}));

describe("POST /api/auth/resend-verification", () => {
  it("rate-limits repeated resends for one email", async () => {
    const email = `resend-${randomUUID()}@example.com`;
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    const responses = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      responses.push(await POST(new NextRequest("http://localhost/api/auth/resend-verification", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email })
      })));
    }

    expect(responses.slice(0, 3).every((response) => response.status === 200)).toBe(true);
    expect(responses[3]?.status).toBe(429);
  });
});
