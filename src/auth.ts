import { PrismaAdapter } from "@auth/prisma-adapter";
import * as GitHubModule from "next-auth/providers/github";
import * as GoogleModule from "next-auth/providers/google";
import type { AuthOptions } from "next-auth";
import type { Adapter } from "next-auth/adapters";
import type { CredentialInput, CredentialsConfig } from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";
import { randomUUID } from "node:crypto";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { rateLimitKey, checkRateLimit } from "@/lib/rate-limit";
import { verifyAndRehashPassword } from "@/services/password-service";

type AdapterUserInput = {
  id?: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  emailVerified?: Date | null;
  role?: Role;
  organizationId?: string;
};

const prismaAdapter = PrismaAdapter(prisma);
const GitHub = GitHubModule.default;
const Google = GoogleModule.default;

const authAdapter: Adapter = {
  ...prismaAdapter,
  async createUser(data: AdapterUserInput) {
    const email = data.email?.toLowerCase();
    if (!email) {
      throw new Error("Email is required.");
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return prisma.user.update({
        where: { email },
        data: {
          name: data.name ?? existingUser.name,
          image: data.image ?? existingUser.image,
          emailVerified: data.emailVerified ?? existingUser.emailVerified
        }
      });
    }

    const organization = await prisma.organization.create({
      data: {
        id: `org-${randomUUID()}`,
        name: `${data.name ?? email}'s workspace`
      }
    });

    return prisma.user.create({
      data: {
        id: data.id ?? randomUUID(),
        name: data.name ?? email,
        email,
        image: data.image ?? null,
        emailVerified: data.emailVerified ?? null,
        role: "admin",
        organizationId: organization.id
      }
    });
  }
};

function providerEmailIsVerified(profile: Record<string, unknown> | undefined) {
  if (!profile) {
    return false;
  }

  const verified = profile["email_verified"] ?? profile["verified"] ?? profile["primary_email_verified"];
  return verified === true;
}

function buildInvalidToken(token: JWT) {
  return {
    ...token,
    sub: undefined,
    email: undefined,
    name: undefined,
    picture: undefined,
    role: undefined,
    organizationId: undefined,
    emailVerified: undefined
  };
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const githubClientId = process.env.GITHUB_CLIENT_ID;
const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;

const credentialsProvider = {
    id: "credentials",
    name: "Credentials",
    type: "credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
      demo: { label: "Demo", type: "text" },
      role: { label: "Role", type: "text" }
    },
    async authorize(credentials) {
      const email = credentials?.email?.toString().trim().toLowerCase();
      const password = credentials?.password?.toString() ?? "";

      const loginKey = rateLimitKey(email || "missing", "login");
      if (!checkRateLimit(loginKey, 10, 15 * 60 * 1000)) {
        throw new Error("Too many login attempts. Please try again later.");
      }

      if (!email || !password) {
        throw new Error("INVALID_CREDENTIALS");
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.passwordHash) {
        throw new Error("INVALID_CREDENTIALS");
      }

      if (!user.emailVerified) {
        throw new Error("EMAIL_NOT_VERIFIED");
      }

      if (!(await verifyAndRehashPassword(user.id, password, user.passwordHash))) {
        throw new Error("INVALID_CREDENTIALS");
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        organizationId: user.organizationId,
        emailVerified: user.emailVerified?.toISOString() ?? null
      };
    }
  } satisfies CredentialsConfig<Record<string, CredentialInput>>;

const providers: AuthOptions["providers"] = [
  credentialsProvider,
  ...(googleClientId && googleClientSecret
    ? [
        Google({
          clientId: googleClientId,
          clientSecret: googleClientSecret
        })
      ]
    : []),
  ...(githubClientId && githubClientSecret
    ? [
        GitHub({
          clientId: githubClientId,
          clientSecret: githubClientSecret,
          profile(profile) {
            return {
              id: String(profile.id),
              name: profile.name ?? profile.login ?? profile.email ?? "GitHub user",
              email: profile.email,
              image: profile.avatar_url
            };
          }
        })
      ]
    : [])
];

export const authOptions: AuthOptions = {
  secret: process.env.AUTH_SECRET,
  adapter: authAdapter,
  session: { strategy: "jwt" },
  providers,
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "credentials") {
        return Boolean((user as { emailVerified?: string | null })?.emailVerified);
      }

      if (!account || !profile) {
        return true;
      }

      const providerProfile = profile as {
        email?: string | null;
        image?: string | null;
        avatar_url?: string | null;
        email_verified?: boolean | string | null;
        verified?: boolean | string | null;
        primary_email_verified?: boolean | string | null;
      };

      const email = typeof providerProfile.email === "string" ? providerProfile.email.toLowerCase() : null;
      if (!email) {
        throw new Error("PROVIDER_EMAIL_MISSING");
      }

      if (account.provider === "google" && !providerEmailIsVerified(providerProfile)) {
        throw new Error("GOOGLE_EMAIL_NOT_VERIFIED");
      }

      if (account.provider === "github" && !providerEmailIsVerified(providerProfile)) {
        throw new Error("GITHUB_EMAIL_NOT_VERIFIED");
      }

      await prisma.user.updateMany({
        where: { email },
        data: {
          emailVerified: new Date(),
          image: providerProfile.image ?? providerProfile.avatar_url ?? undefined
        }
      });

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.name = user.name;
        token.email = user.email;
        token.picture = user.image ?? undefined;
        token.role = (user as { role?: import("@prisma/client").Role }).role;
        token.organizationId = (user as { organizationId?: string }).organizationId;
        token.emailVerified = (user as { emailVerified?: string | null }).emailVerified ?? null;
        return token;
      }

      if (!token.sub) {
        return buildInvalidToken(token);
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: token.sub },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
          organizationId: true,
          emailVerified: true
        }
      });

      if (!dbUser) {
        return buildInvalidToken(token);
      }

      token.sub = dbUser.id;
      token.name = dbUser.name;
      token.email = dbUser.email;
      token.picture = dbUser.image ?? undefined;
      token.role = dbUser.role;
      token.organizationId = dbUser.organizationId;
      token.emailVerified = dbUser.emailVerified?.toISOString() ?? null;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as never) ?? "admin";
        session.user.organizationId = (token.organizationId as string) ?? "";
        session.user.emailVerified = (token.emailVerified as string | null) ?? null;
      }

      return session;
    }
  }
};