import { pbkdf2Sync } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { verifyAndRehashPassword } from "@/services/password-service";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { update: vi.fn() }
  }
}));

describe("verifyAndRehashPassword", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.user.update).mockResolvedValue({
      id: "user-1",
      organizationId: "org-1",
      name: "Test User",
      email: "test@example.com",
      passwordHash: "$argon2id$",
      emailVerified: new Date("2026-01-01T00:00:00.000Z"),
      image: null,
      role: "admin"
    });
  });

  it("rehashes a valid legacy password and persists Argon2id", async () => {
    const password = "legacy-password";
    const salt = "0123456789abcdef0123456789abcdef";
    const digest = pbkdf2Sync(password, salt, 1_000, 64, "sha512").toString("hex");

    await expect(
      verifyAndRehashPassword("user-1", password, `${salt}:${digest}`)
    ).resolves.toBe(true);

    const update = vi.mocked(prisma.user.update).mock.calls[0]?.[0];
    expect(update?.where).toEqual({ id: "user-1" });
    expect(update?.data.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it("does not rehash an incorrect password", async () => {
    const password = "legacy-password";
    const salt = "0123456789abcdef0123456789abcdef";
    const digest = pbkdf2Sync(password, salt, 1_000, 64, "sha512").toString("hex");

    await expect(
      verifyAndRehashPassword("user-1", "wrong-password", `${salt}:${digest}`)
    ).resolves.toBe(false);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
