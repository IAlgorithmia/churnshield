import type { NextRequest } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { hashPassword } from "@/lib/crypto";
import { createEmailVerificationToken } from "@/lib/email-verification";
import { sendVerificationEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/api-response";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  organizationName: z.string().min(2).max(120),
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200),
  confirmPassword: z.string().min(8).max(200)
}).refine((value) => value.password === value.confirmPassword, {
  message: "Passwords must match.",
  path: ["confirmPassword"]
});

export async function POST(request: NextRequest) {
  try {
    const body = registerSchema.parse(await request.json());

    if (!checkRateLimit(rateLimitKey(body.email, "register"), 5, 60 * 60 * 1000)) {
      throw Object.assign(new Error("Registration rate limit exceeded. Try again later."), { status: 429 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: body.email } });
    if (existingUser) {
      throw Object.assign(new Error("Unable to create account. Please try a different email."), { status: 400 });
    }

    const organization = await prisma.organization.create({
      data: {
        id: `org-${randomUUID()}`,
        name: body.organizationName
      }
    });

    const user = await prisma.user.create({
      data: {
        id: `user-${randomUUID()}`,
        organizationId: organization.id,
        name: body.name,
        email: body.email,
        passwordHash: await hashPassword(body.password),
        role: "admin",
        emailVerified: null
      }
    });

    const { token } = await createEmailVerificationToken(user.email);
    const verificationUrl = new URL("/verify-email", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
    verificationUrl.searchParams.set("token", token);

    await sendVerificationEmail({
      to: user.email,
      verificationUrl: verificationUrl.toString()
    });

    return ok({
      success: true,
      ...(process.env.NODE_ENV === "test" ? { verificationToken: token } : {})
    }, 201);
  } catch (error) {
    return fail(error);
  }
}
