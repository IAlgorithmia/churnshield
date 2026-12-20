import type { NextRequest } from "next/server";
import type { Role, User } from "@prisma/client";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

export type Session = {
  user: Pick<User, "id" | "name" | "email" | "role" | "organizationId" | "emailVerified">;
  organization: { id: string; name: string };
};

export async function getSession(_request?: NextRequest): Promise<Session> {
  void _request;
  const session = (await getServerSession(authOptions as never)) as Session | null;

  if (!session?.user?.id) {
    throw Object.assign(new Error("Unauthorized: No valid session"), { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { organization: true }
  });

  if (!user) {
    throw Object.assign(new Error("Unauthorized: User not found"), { status: 401 });
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
      emailVerified: user.emailVerified
    },
    organization: {
      id: user.organization.id,
      name: user.organization.name
    }
  };
}

export function assertRole(session: Session, allowedRoles: Role[]) {
  if (!allowedRoles.includes(session.user.role)) {
    throw Object.assign(new Error("You do not have permission to perform this action."), { status: 403 });
  }
}
