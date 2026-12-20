"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { titleize } from "@/lib/format";
import { api } from "@/lib/api-client";

type Action = {
  id: string;
  type: string;
  status: string;
  title: string;
  dueDate: string | Date | null;
  outcome: string | null;
  customer: { id: string; name: string };
  owner: { id: string; name: string };
};

export function ActionsBoard({ initialActions, owners, defaultOwnerId }: { initialActions: Action[]; owners: Array<{ id: string; name: string }>; defaultOwnerId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [actions, setActions] = useState<Action[]>(initialActions);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filterOwner = params.get("ownerId") ?? defaultOwnerId ?? "";

  const updateStatus = async (actionId: string, newStatus: string, outcomeText?: string) => {
    setLoadingId(actionId);
    setError(null);
    try {
      await api.updateAction(actionId, { status: newStatus, outcome: outcomeText });
      setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, status: newStatus, outcome: outcomeText || null } : a)));
      setCompletingId(null);
      setOutcome("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred.");
    } finally {
      setLoadingId(null);
    }
  };

  const filtered = filterOwner ? actions.filter((a) => a.owner.id === filterOwner) : actions;
  const columns = ["open", "in_progress", "complete"] as const;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="panel" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <label className="eyebrow" style={{ margin: 0 }}>Filter by owner</label>
        <select
          value={filterOwner}
          onChange={(e) => {
            const next = new URLSearchParams(params.toString());
            if (e.target.value) next.set("ownerId", e.target.value);
            else next.delete("ownerId");
            router.push(`/actions?${next.toString()}`);
          }}
          style={{ padding: "8px 12px", borderRadius: 12, border: "1px solid var(--line)" }}
        >
          <option value="">All owners</option>
          {owners.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      </div>
      {error ? <div style={{ background: "rgba(232, 93, 63, 0.12)", color: "#9b2d1d", padding: 12, borderRadius: 12 }}><strong>Error:</strong> {error}</div> : null}
      <section className="grid cols-3 actions-columns">
        {columns.map((status) => (
          <div className="panel" key={status} style={{ minHeight: "50vh", background: "rgba(255, 248, 236, 0.62)" }}>
            <h2 style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid var(--line)", paddingBottom: 10 }}>
              <span>{titleize(status)}</span>
              <span className="badge low">{filtered.filter((a) => a.status === status).length}</span>
            </h2>
            <div className="grid" style={{ gap: 14, marginTop: 14 }}>
              {filtered.filter((a) => a.status === status).map((action) => (
                <article className="action-card" key={action.id} style={{ background: "#fff", boxShadow: "0 4px 12px rgba(7, 26, 31, 0.04)", opacity: loadingId === action.id ? 0.6 : 1 }}>
                  <span className={`badge ${action.type === "save" ? "critical" : "good"}`} style={{ fontSize: 9 }}>{titleize(action.type)}</span>
                  <h3 style={{ fontSize: 16, margin: "8px 0 4px" }}>{action.title}</h3>
                  <p className="muted" style={{ fontSize: 12 }}>{action.customer.name} · {action.owner.name}</p>
                  {action.status === "open" && <button className="button" style={{ fontSize: 11, marginTop: 8, width: "100%" }} onClick={() => updateStatus(action.id, "in_progress")} disabled={loadingId !== null}>Start Action</button>}
                  {action.status === "in_progress" && (
                    completingId === action.id ? (
                      <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                        <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Outcome" style={{ padding: 6, borderRadius: 8, border: "1px solid var(--line)", fontSize: 12 }} />
                        <button className="button" style={{ fontSize: 11 }} onClick={() => updateStatus(action.id, "complete", outcome)}>Save</button>
                      </div>
                    ) : (
                      <button className="button" style={{ fontSize: 11, marginTop: 8, width: "100%" }} onClick={() => setCompletingId(action.id)}>Complete Action</button>
                    )
                  )}
                  {action.status === "complete" && action.outcome ? <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Outcome: {action.outcome}</p> : null}
                </article>
              ))}
              {!filtered.filter((a) => a.status === status).length ? <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>No {titleize(status).toLowerCase()} actions.</p> : null}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
