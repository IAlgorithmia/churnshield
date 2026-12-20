import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { POST } from "@/app/api/auth/register/route";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), create: vi.fn() },
    organization: { create: vi.fn() }
  }
}));

vi.mock("@/lib/crypto", () => ({
  hashPassword: vi.fn().mockResolvedValue("$argon2id$test")
}));

vi.mock("@/lib/email-verification", () => ({
  createEmailVerificationToken: vi.fn().mockResolvedValue({ token: "test-token" })
}));

vi.mock("@/lib/email", () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined)
}));

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.organization.create).mockResolvedValue({
      id: "org-test",
      name: "Test Organization",
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });
    vi.mocked(prisma.user.create).mockResolvedValue({
      id: "user-test",
      organizationId: "org-test",
      name: "Test User",
      email: "test@example.com",
      passwordHash: "$argon2id$test",
      emailVerified: null,
      image: null,
      role: "admin"
    });
  });

  it("returns a verification token only to the test environment", async () => {
    const email = `register-${randomUUID()}@example.com`;
    const response = await POST(new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Test User",
        organizationName: "Test Organization",
        email,
        password: "Password123!",
        confirmPassword: "Password123!"
      })
    }));

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      verificationToken: "test-token"
    });
  });

  it("rate-limits repeated registration requests for one email", async () => {
    const email = `rate-limit-${randomUUID()}@example.com`;
    const makeRequest = () => new NextRequest("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Test User",
        organizationName: "Test Organization",
        email,
        password: "Password123!",
        confirmPassword: "Password123!"
      })
    });

    const responses = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      responses.push(await POST(makeRequest()));
    }

    expect(responses.slice(0, 5).every((response) => response.status === 201)).toBe(true);
    expect(responses[5]?.status).toBe(429);
  });
});
