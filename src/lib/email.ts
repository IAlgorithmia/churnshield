import nodemailer from "nodemailer";

type VerificationEmailInput = {
  to: string;
  verificationUrl: string;
};

export async function sendVerificationEmail({ to, verificationUrl }: VerificationEmailInput) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_FROM) {
    if (process.env.NODE_ENV === "test") {
      return;
    }
    throw new Error("Verification email delivery is not configured.");
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER && SMTP_PASSWORD ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined
  });

  await transport.sendMail({
    from: SMTP_FROM,
    to,
    subject: "Verify your ChurnShield email",
    text: `Verify your email: ${verificationUrl}`,
    html: `<p>Verify your email to finish creating your ChurnShield account.</p><p><a href="${verificationUrl}">Verify email</a></p>`
  });
}
