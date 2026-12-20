import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const DEFAULT_EXPIRY_HOURS = 24;

export function hashVerificationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createEmailVerificationToken(email: string, expiresInHours = DEFAULT_EXPIRY_HOURS) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashVerificationToken(token);
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

  await prisma.emailVerificationToken.create({
    data: {
      email: email.toLowerCase(),
      tokenHash,
      expiresAt
    }
  });

  return { token, tokenHash, expiresAt };
}

export async function verifyEmailToken(token: string) {
  const tokenHash = hashVerificationToken(token);
  const storedToken = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash }
  });

  if (!storedToken || storedToken.consumedAt || storedToken.expiresAt <= new Date()) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { email: storedToken.email }
  });

  if (!user) {
    return null;
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() }
    }),
    prisma.emailVerificationToken.update({
      where: { tokenHash },
      data: { consumedAt: new Date() }
    })
  ]);

  return { email: storedToken.email, userId: user.id };
}
