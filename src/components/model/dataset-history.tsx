"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { Skeleton } from "@/components/ui/skeleton";

export function DatasetHistory() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["datasets"],
    queryFn: () => api.getDatasets()
  });

  if (isLoading) return <Skeleton height={120} />;
  if (error) return <p className="muted">Could not load dataset history.</p>;

  const items = data?.items ?? [];
  if (!items.length) return <p className="muted">No datasets uploaded yet.</p>;

  return (
    <table className="table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Status</th>
          <th>Rows</th>
          <th>Uploaded</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {items.map((d) => (
          <tr key={d.id}>
            <td>{d.name}</td>
            <td><span className={`badge ${d.status === "processed" ? "good" : d.status === "failed" ? "critical" : "low"}`}>{d.status}</span></td>
            <td>{d.rowCount}</td>
            <td>{new Date(d.createdAt).toLocaleDateString()}</td>
            <td>
              {d.status === "processed" ? (
                <a
                  href={`/api/datasets/${d.id}/download`}
                  download
                  className="button"
                  style={{
                    padding: "6px 12px",
                    fontSize: "12px",
                    borderRadius: "12px",
                    background: "var(--ink)",
                    color: "var(--canvas)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    textDecoration: "none"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--teal)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "var(--ink)";
                  }}
                >
                  Download
                </a>
              ) : (
                <span className="muted" style={{ fontSize: "12px" }}>—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
