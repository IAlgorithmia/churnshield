"use client";

import { useState } from "react";
import { titleize } from "@/lib/format";
import { api } from "@/lib/api-client";

type Action = {
  id: string;
  type: string;
  status: string;
  title: string;
  dueDate: string | Date | null;
  outcome: string | null;
  owner?: { name: string };
};

export function CustomerActionsManager({
  customerId,
  initialActions,
  ownerId
}: {
  customerId: string;
  initialActions: Action[];
  ownerId: string;
}) {
  const [actions, setActions] = useState<Action[]>(initialActions);
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState<"save" | "cross_sell" | "research">("save");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completingActionId, setCompletingActionId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.length < 3) {
      setError("Title must be at least 3 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.createAction({
        customerId,
        ownerId,
        type,
        title,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined
      });
      setActions((prev) => [...prev, data as Action]);
      setTitle("");
      setDueDate("");
      setShowForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (actionId: string) => {
    if (!outcome.trim()) {
      setError("Please describe the outcome of this action.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.updateAction(actionId, { status: "complete", outcome });
      setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, status: "complete", outcome } : a)));
      setCompletingActionId(null);
      setOutcome("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const activeAction = actions.find((a) => a.status !== "complete");
  const completedActions = actions.filter((a) => a.status === "complete");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="panel" style={{ background: "rgba(255,255,255,0.4)" }}>
        <p className="eyebrow" style={{ margin: 0 }}>Next action</p>
        {activeAction ? (
          <div style={{ marginTop: 8 }}>
            <span className={`badge ${activeAction.type === "save" ? "critical" : "good"}`} style={{ fontSize: 10 }}>{activeAction.type}</span>
            <h3 style={{ margin: "6px 0 2px" }}>{activeAction.title}</h3>
            <p className="muted" style={{ margin: "0 0 10px", fontSize: 13 }}>
              Status: <strong>{titleize(activeAction.status)}</strong>
              {activeAction.dueDate ? ` · Due ${new Date(activeAction.dueDate).toLocaleDateString()}` : ""}
            </p>
            {completingActionId === activeAction.id ? (
              <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Describe what happened" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--line)", fontSize: 13 }} disabled={loading} />
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="button" style={{ fontSize: 12, padding: "6px 12px" }} onClick={() => handleComplete(activeAction.id)} disabled={loading}>Save Outcome</button>
                  <button className="button" style={{ background: "transparent", color: "var(--ink)", border: "1px solid var(--line)", fontSize: 12, padding: "6px 12px" }} onClick={() => setCompletingActionId(null)} disabled={loading}>Cancel</button>
                </div>
              </div>
            ) : (
              <button className="button" style={{ fontSize: 12, padding: "6px 12px", marginTop: 4 }} onClick={() => setCompletingActionId(activeAction.id)}>Complete Action</button>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 8 }}>
            <p className="muted" style={{ margin: "0 0 10px", fontSize: 14 }}>No active actions assigned.</p>
            {!showForm && <button className="button" style={{ fontSize: 12, padding: "6px 12px" }} onClick={() => setShowForm(true)}>Add action</button>}
          </div>
        )}
        {showForm && (
          <form onSubmit={handleCreate} style={{ display: "grid", gap: 10, marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <select value={type} onChange={(e) => setType(e.target.value as typeof type)} style={{ padding: 6, borderRadius: 8, border: "1px solid var(--line)" }}>
                <option value="save">Save</option>
                <option value="cross_sell">Cross Sell</option>
                <option value="research">Research</option>
              </select>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={{ padding: 5, borderRadius: 8, border: "1px solid var(--line)" }} />
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title" style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--line)", fontSize: 13 }} />
            <button type="submit" className="button" style={{ fontSize: 12, padding: "6px 12px", width: "fit-content" }} disabled={loading}>Create Action</button>
          </form>
        )}
        {error ? <p style={{ color: "var(--ember)", fontSize: 12, margin: "10px 0 0", fontWeight: "bold" }}>{error}</p> : null}
      </div>
      {completedActions.length > 0 && (
        <div className="panel" style={{ background: "rgba(255,255,255,0.2)" }}>
          <h3 style={{ fontSize: 14, margin: "0 0 10px" }}>Completed History ({completedActions.length})</h3>
          {completedActions.map((a) => (
            <div key={a.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 6, fontSize: 13, marginBottom: 6 }}>
              <span className="badge good" style={{ fontSize: 8 }}>{a.type}</span> <strong>{a.title}</strong>
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>Outcome: <em>{a.outcome}</em></p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
