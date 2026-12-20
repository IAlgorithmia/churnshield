"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function CustomerFilters({ owners }: { owners: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const params = useSearchParams();

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`/customers?${next.toString()}`);
  };

  return (
    <div className="panel filter-bar" style={{ marginBottom: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
      <input
        placeholder="Search accounts"
        defaultValue={params.get("query") ?? ""}
        onChange={(e) => update("query", e.target.value)}
        style={{ padding: "8px 12px", borderRadius: 12, border: "1px solid var(--line)" }}
      />
      <select defaultValue={params.get("riskTier") ?? ""} onChange={(e) => update("riskTier", e.target.value)} style={{ padding: "8px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
        <option value="">All risk tiers</option>
        <option value="critical">Critical</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
      <select defaultValue={params.get("segment") ?? ""} onChange={(e) => update("segment", e.target.value)} style={{ padding: "8px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
        <option value="">All segments</option>
        <option value="smb">SMB</option>
        <option value="mid_market">Mid-market</option>
        <option value="enterprise">Enterprise</option>
      </select>
      <select defaultValue={params.get("ownerId") ?? ""} onChange={(e) => update("ownerId", e.target.value)} style={{ padding: "8px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
        <option value="">All owners</option>
        {owners.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}
