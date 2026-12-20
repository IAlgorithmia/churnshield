import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/auth";
import { verifyAndRehashPassword } from "@/services/password-service";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    organization: { create: vi.fn() }
  }
}));

vi.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: vi.fn(() => ({}))
}));

vi.mock("next-auth/providers/google", () => ({
  default: vi.fn(() => ({ id: "google" }))
}));

vi.mock("next-auth/providers/github", () => ({
  default: vi.fn(() => ({ id: "github" }))
}));

vi.mock("@/services/password-service", () => ({
  verifyAndRehashPassword: vi.fn()
}));

describe("credentials login", () => {
  const credentialsProvider = authOptions.providers.find(
    (provider) => provider.id === "credentials"
  );

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "user-1",
      organizationId: "org-1",
      name: "Test User",
      email: "login@example.com",
      passwordHash: "$argon2id$stored-hash",
      emailVerified: new Date("2026-01-01T00:00:00.000Z"),
      image: null,
      role: "admin"
    });
    vi.mocked(verifyAndRehashPassword).mockResolvedValue(true);
  });

  it("limits repeated login attempts for a normalized email", async () => {
    if (!credentialsProvider || credentialsProvider.type !== "credentials") {
      throw new Error("Credentials provider is missing.");
    }

    const authorize = credentialsProvider.authorize;
    const request = { body: {}, query: {}, headers: {}, method: "POST" as const };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expect(authorize({
        email: " LOGIN@example.com ",
        password: "Password123!"
      }, request)).resolves.toMatchObject({ id: "user-1" });
    }

    await expect(authorize({
      email: "login@example.com",
      password: "Password123!"
    }, request)).rejects.toThrow("Too many login attempts.");
  });
});
