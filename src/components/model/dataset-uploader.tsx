"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { ApiError, api, type ApiRowError, type DatasetUploadResult } from "@/lib/api-client";
import { MAX_DATASET_ROWS } from "@/lib/dataset-upload-constants";

function RowErrorReport({ rowErrors }: { rowErrors: ApiRowError[] }) {
  if (!rowErrors.length) {
    return null;
  }

  const displayedErrors = rowErrors.slice(0, 100);
  return (
    <div style={{ marginTop: 12, fontSize: 13 }}>
      <strong>{rowErrors.length} row{rowErrors.length === 1 ? "" : "s"} quarantined:</strong>
      <ul style={{ margin: "8px 0 0", paddingLeft: 22 }}>
        {displayedErrors.map((rowError) => (
          <li key={rowError.lineNumber}>
            Line {rowError.lineNumber}: {rowError.errors.join(" ")}
          </li>
        ))}
      </ul>
      {rowErrors.length > displayedErrors.length ? (
        <p>Showing the first {displayedErrors.length} row errors.</p>
      ) : null}
    </div>
  );
}

export function DatasetUploader() {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState<DatasetUploadResult | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Please select a CSV file first.");
      const formData = new FormData();
      formData.append("name", name || "Uploaded customer panel");
      formData.append("file", file);
      return api.uploadDataset(formData);
    },
    onSuccess: (data) => {
      setResult(data);
      setName("");
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped?.name.endsWith(".csv")) setFile(dropped);
  };

  return (
    <div className="panel upload-box" style={{ background: "rgba(255, 255, 255, 0.42)", position: "relative" }}>
      <h2>CSV upload</h2>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 14, flexWrap: "wrap", marginBottom: 20 }}>
        <p className="muted" style={{ margin: 0 }}>
          Required columns: <code>customer_id</code>, <code>customer_name</code>, <code>segment</code>, <code>mrr</code>,{" "}
          <code>snapshot_month</code>, <code>usage_30d</code>, <code>usage_delta_pct</code>.
          <span style={{ display: "block", marginTop: 6, fontSize: 12 }}>
            Optional: <code>support_tickets_30d</code>, <code>tenure_months</code>, <code>payment_failures_90d</code>, <code>nps</code>.
          </span>
          <span style={{ display: "block", marginTop: 6, fontSize: 12 }}>
            Maximum {MAX_DATASET_ROWS.toLocaleString("en-US")} data rows. Invalid rows are quarantined with line-numbered errors; blank optional counts default to 0 and blank NPS is unset.
          </span>
        </p>

        <a
          href="/api/datasets/sample"
          className="button"
          style={{ fontSize: 12, padding: "8px 14px", whiteSpace: "nowrap", height: "fit-content" }}
        >
          Download sample CSV
        </a>
      </div>

      {result ? (
        <div className="panel" style={{ background: "rgba(47, 156, 149, 0.12)", border: "1px solid var(--teal)", borderRadius: 16, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: "var(--teal)", margin: "0 0 8px" }}>Upload Complete</h3>
          <p style={{ margin: "0 0 12px", fontSize: 14 }}>
            Scoring run <code>{result.scoringRunId.substring(0, 12)}...</code> scored <strong>{result.rowCount}</strong> valid rows.
            {result.quarantinedCount > 0 ? <> <strong>{result.quarantinedCount}</strong> invalid rows were quarantined.</> : null}
          </p>
          <RowErrorReport rowErrors={result.rowErrors} />
          <div style={{ display: "flex", gap: 10 }}>
            <Link href="/dashboard" className="button" style={{ fontSize: 12, padding: "8px 14px" }}>
              Go to Dashboard
            </Link>
            <button className="button" style={{ background: "transparent", color: "var(--ink)", border: "1px solid var(--line)", fontSize: 12, padding: "8px 14px" }} onClick={() => setResult(null)}>
              Upload Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={{
              border: `2px dashed ${dragOver ? "var(--teal)" : "var(--line)"}`,
              borderRadius: 16,
              padding: 24,
              textAlign: "center",
              background: dragOver ? "rgba(47,156,149,0.08)" : "transparent"
            }}
          >
            <p className="muted" style={{ margin: "0 0 10px" }}>Drag and drop a CSV here, or browse below.</p>
            <input id="file-input" type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] || null)} disabled={mutation.isPending} />
            {file ? <p style={{ marginTop: 8, fontSize: 13 }}>Selected: <strong>{file.name}</strong></p> : null}
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dataset name (e.g. June 2026 Customer Cohort)"
            disabled={mutation.isPending}
            style={{ width: "100%", padding: "10px 14px", borderRadius: 12, border: "1px solid var(--line)" }}
          />
          {mutation.error ? (
            <div style={{ background: "rgba(232, 93, 63, 0.12)", color: "#9b2d1d", padding: 12, borderRadius: 12, fontSize: 13, border: "1px solid rgba(232, 93, 63, 0.3)" }}>
              <strong>Error:</strong> {mutation.error.message}
              {mutation.error instanceof ApiError ? <RowErrorReport rowErrors={mutation.error.rowErrors} /> : null}
            </div>
          ) : null}
          <button type="submit" className="button" disabled={mutation.isPending} style={{ width: "fit-content" }}>
            {mutation.isPending ? "Validating & Scoring..." : "Validate Upload"}
          </button>
        </form>
      )}
    </div>
  );
}
