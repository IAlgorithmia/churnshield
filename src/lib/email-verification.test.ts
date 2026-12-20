import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createEmailVerificationToken, verifyEmailToken, hashVerificationToken } from "@/lib/email-verification";
import { hashPassword } from "@/lib/crypto";

describe("email verification tokens", () => {
  const email = `verification-${randomUUID()}@churnshield.test`;
  const orgId = `org-${randomUUID()}`;
  const userId = `user-${randomUUID()}`;

  beforeAll(async () => {
    await prisma.organization.create({
      data: {
        id: orgId,
        name: "Verification Test Org"
      }
    });

    await prisma.user.create({
      data: {
        id: userId,
        organizationId: orgId,
        name: "Verification Test User",
        email,
        passwordHash: await hashPassword("Password123!"),
        role: "admin",
        emailVerified: null
      }
    });
  });

  afterAll(async () => {
    await prisma.emailVerificationToken.deleteMany({ where: { email } });
    await prisma.user.deleteMany({ where: { email } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
  });

  it("stores a hashed verification token", async () => {
    const token = await createEmailVerificationToken(email);
    const tokenRecord = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashVerificationToken(token.token) }
    });

    expect(tokenRecord).toBeTruthy();
    expect(tokenRecord?.tokenHash).not.toBe(token.token);
    expect(tokenRecord?.email).toBe(email);
  });

  it("verifies a token once and rejects reuse", async () => {
    const { token } = await createEmailVerificationToken(email);

    const firstResult = await verifyEmailToken(token);
    expect(firstResult?.email).toBe(email);

    const userAfterVerify = await prisma.user.findUnique({ where: { email } });
    expect(userAfterVerify?.emailVerified).toBeTruthy();

    const secondResult = await verifyEmailToken(token);
    expect(secondResult).toBeNull();
  });
});
