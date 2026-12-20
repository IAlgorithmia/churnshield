import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/shell/app-shell";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  let session;
  try {
    session = await getSession();
  } catch {
    redirect("/login");
  }

  return (
    <AppShell currentRole={session.user.role}>
      {children}
    </AppShell>
  );
}
