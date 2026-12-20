import { percent } from "@/lib/format";

type Run = {
  id: string;
  validationWindowStart: string;
  validationWindowEnd: string;
  accuracy: number;
  passedAccuracyFloor: boolean;
};

export function RetrainingTimeline({ runs }: { runs: Run[] }) {
  if (!runs.length) return <p className="muted">No retraining runs yet.</p>;

  return (
    <div className="timeline" style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 8 }}>
      {runs.map((run) => (
        <div key={run.id} className="panel" style={{ minWidth: 200, flex: "0 0 auto" }}>
          <p className="eyebrow" style={{ margin: 0 }}>{run.validationWindowStart} → {run.validationWindowEnd}</p>
          <div className="metric-value" style={{ fontSize: 28 }}>{percent(run.accuracy)}</div>
          <span className={`badge ${run.passedAccuracyFloor ? "good" : "critical"}`}>
            {run.passedAccuracyFloor ? "Pass" : "Review"}
          </span>
        </div>
      ))}
    </div>
  );
}
