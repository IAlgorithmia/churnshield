import { getSession } from "@/lib/auth";

export async function getOrgContext() {
  // We call getSession without a try/catch so that auth errors propagate
  // to the (authenticated)/layout.tsx which handles the redirect to /login.
  const session = await getSession();
  return {
    orgId: session.organization.id,
    userId: session.user.id,
    role: session.user.role,
    organizationName: session.organization.name,
    userName: session.user.name,
    session
  };
}
