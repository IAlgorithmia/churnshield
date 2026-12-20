"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RoleSwitcher } from "@/components/shell/role-switcher";

const navItems = [
  ["/dashboard", "Dashboard"],
  ["/customers", "Risk Queue"],
  ["/retraining", "Retraining"],
  ["/datasets", "Datasets"],
  ["/actions", "Actions"],
  ["/settings", "Settings"]
] as const;

export function AppShell({ children, currentRole }: { children: React.ReactNode; currentRole: string }) {
  const pathname = usePathname();

  const handleLogout = async () => {
    try {
      await signOut({ callbackUrl: "/login" });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <div className="brand">ChurnShield</div>
          <p>Temporal churn risk, SHAP-style evidence, retraining trust, and cross-sell focus in one retention cockpit.</p>
          <nav className="nav" aria-label="Main navigation">
            {navItems.map(([href, label]) => (
              <Link href={href} key={href} className={pathname === href || pathname.startsWith(`${href}/`) ? "active" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
        
        <div>
          <RoleSwitcher currentRole={currentRole} />
          <button
            onClick={handleLogout}
            style={{
              width: "100%",
              marginTop: 12,
              padding: "10px 12px",
              borderRadius: "12px",
              background: "transparent",
              color: "rgba(244, 233, 216, 0.6)",
              border: "1px solid rgba(244, 233, 216, 0.15)",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "13px",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--ember)";
              e.currentTarget.style.borderColor = "var(--ember)";
              e.currentTarget.style.background = "rgba(232, 93, 63, 0.08)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "rgba(244, 233, 216, 0.6)";
              e.currentTarget.style.borderColor = "rgba(244, 233, 216, 0.15)";
              e.currentTarget.style.background = "transparent";
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {navItems.slice(0, 5).map(([href, label]) => (
          <Link href={href} key={href} className={pathname === href ? "active" : undefined}>
            {label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
