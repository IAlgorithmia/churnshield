"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

const roles = [
  { value: "csm", email: "csm@churnshield.test", label: "Casey CSM (CSM)" },
  { value: "revenue_leader", email: "revenue@churnshield.test", label: "Rhea Revenue (Leader)" },
  { value: "data_scientist", email: "data@churnshield.test", label: "Devon Data (Scientist)" },
  { value: "admin", email: "admin@churnshield.test", label: "Avery Admin (Admin)" }
];

export function RoleSwitcher({ currentRole }: { currentRole: string }) {
  const [selected, setSelected] = useState(currentRole);

  const switchRole = async (role: string) => {
    const target = roles.find((entry) => entry.value === role);
    if (!target) {
      return;
    }

    const result = await signIn("credentials", {
      email: target.email,
      password: "password123",
      redirect: false
    });

    if (result?.error) {
      console.error("Demo role switch failed:", result.error);
      return;
    }

    window.location.reload();
  };

  return (
    <div className="role-switcher" style={{ padding: "12px 0", borderTop: "1px solid rgba(244, 233, 216, 0.16)" }}>
      <label htmlFor="role-select" style={{ fontSize: 10, color: "rgba(244, 233, 216, 0.6)", display: "block", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: "bold" }}>
        Switch Demo Role
      </label>
      <select
        id="role-select"
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
          void switchRole(e.target.value);
        }}
        style={{
          width: "100%",
          padding: "8px 12px",
          borderRadius: "12px",
          background: "rgba(255,255,255,0.06)",
          color: "#F4E9D8",
          border: "1px solid rgba(244, 233, 216, 0.3)",
          cursor: "pointer",
          outline: "none"
        }}
      >
        {roles.map((r) => (
          <option key={r.value} value={r.value} style={{ background: "#071A1F" }}>
            {r.label}
          </option>
        ))}
      </select>
    </div>
  );
}
