import type { NextRequest } from "next/server";
import { z } from "zod";
import { createEmailVerificationToken } from "@/lib/email-verification";
import { sendVerificationEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/api-response";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";

const resendSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase())
});

export async function POST(request: NextRequest) {
  try {
    const { email } = resendSchema.parse(await request.json());
    if (!checkRateLimit(rateLimitKey(email, "resend-verification"), 3, 60 * 60 * 1000)) {
      throw Object.assign(new Error("Verification resend rate limit exceeded. Try again later."), { status: 429 });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (user && !user.emailVerified) {
      const { token } = await createEmailVerificationToken(email);
      const verificationUrl = new URL("/verify-email", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      verificationUrl.searchParams.set("token", token);
      await sendVerificationEmail({ to: email, verificationUrl: verificationUrl.toString() });
    }

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
