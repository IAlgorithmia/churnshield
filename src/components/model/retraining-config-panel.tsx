"use client";

import { useState } from "react";

export type RetrainingParams = {
  version: string;
  samplingStrategy: string;
  lossStrategy: string;
  minAccuracy: number;
  learningRate: number;
  maxDepth: number;
};

const DEFAULT_PARAMS: RetrainingParams = {
  version: "temporal-xgb-v1",
  samplingStrategy: "SMOTE-ENN minority cleanup metadata",
  lossStrategy: "custom_loss_weighted_recall",
  minAccuracy: 0.85,
  learningRate: 0.1,
  maxDepth: 6
};

const SAMPLING_STRATEGIES = [
  { value: "SMOTE-ENN minority cleanup metadata", label: "SMOTE-ENN (Recommended)" },
  { value: "Random Over-sampling", label: "Random Over-sampling" },
  { value: "None", label: "None (Imbalanced — use with caution)" }
];

const LOSS_STRATEGIES = [
  { value: "custom_loss_weighted_recall", label: "Custom Weighted Recall (Recommended)" },
  { value: "Binary Cross Entropy", label: "Binary Cross Entropy" }
];

type Props = {
  onTrigger: (params: RetrainingParams) => void;
  isPending: boolean;
  isLocked: boolean;
};

export function RetrainingConfigPanel({ onTrigger, isPending, isLocked }: Props) {
  const [params, setParams] = useState<RetrainingParams>(DEFAULT_PARAMS);
  const [expanded, setExpanded] = useState(false);

  function setParam<K extends keyof RetrainingParams>(key: K, value: RetrainingParams[K]) {
    setParams((prev) => ({ ...prev, [key]: value }));
  }

  const inputStyle = {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid rgba(7, 26, 31, 0.18)",
    background: "rgba(255,255,255,0.6)",
    color: "#071A1F",
    fontSize: 14,
    outline: "none"
  } as const;

  const labelStyle = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
    color: "var(--slate)",
    marginBottom: 6
  };

  return (
    <div className="panel" style={{ marginBottom: 18 }}>
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: expanded ? 24 : 0 }}>
        <div>
          <h2 style={{ margin: 0 }}>Model configuration</h2>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            Adjust parameters before triggering a new retraining run.
          </p>
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            border: "1px solid var(--line)",
            background: "transparent",
            cursor: "pointer",
            fontWeight: 700,
            fontSize: 13,
            color: "var(--ink)"
          }}
        >
          {expanded ? "Collapse ▲" : "Configure ▼"}
        </button>
      </div>

      {/* Collapsed: show current summary */}
      {!expanded && (
        <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="badge low" style={{ fontWeight: 700, fontSize: 11 }}>{params.version}</span>
          <span className="badge medium" style={{ fontWeight: 700, fontSize: 11 }}>
            {SAMPLING_STRATEGIES.find(s => s.value === params.samplingStrategy)?.label ?? params.samplingStrategy}
          </span>
          <span className="badge low" style={{ fontWeight: 700, fontSize: 11 }}>
            Floor {Math.round(params.minAccuracy * 100)}%
          </span>
          <span className="badge low" style={{ fontWeight: 700, fontSize: 11 }}>
            lr={params.learningRate} depth={params.maxDepth}
          </span>
        </div>
      )}

      {expanded && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px 28px" }}>
          {/* Model version name */}
          <div>
            <label style={labelStyle}>Model Version Name</label>
            <input
              id="model-version"
              type="text"
              value={params.version}
              onChange={(e) => setParam("version", e.target.value)}
              placeholder="e.g. temporal-xgb-v2"
              style={inputStyle}
            />
          </div>

          {/* Accuracy floor */}
          <div>
            <label style={labelStyle}>
              Accuracy Floor: <strong>{Math.round(params.minAccuracy * 100)}%</strong>
            </label>
            <input
              id="accuracy-floor"
              type="range"
              min={0.70}
              max={0.95}
              step={0.01}
              value={params.minAccuracy}
              onChange={(e) => setParam("minAccuracy", parseFloat(e.target.value))}
              style={{ width: "100%", accentColor: "var(--teal)", cursor: "pointer", marginTop: 6 }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--slate)", marginTop: 2 }}>
              <span>70%</span><span>95%</span>
            </div>
          </div>

          {/* Sampling strategy */}
          <div>
            <label style={labelStyle}>Class-Balancing Strategy</label>
            <select
              id="sampling-strategy"
              value={params.samplingStrategy}
              onChange={(e) => setParam("samplingStrategy", e.target.value)}
              style={{ ...inputStyle, appearance: "auto" }}
            >
              {SAMPLING_STRATEGIES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* Loss strategy */}
          <div>
            <label style={labelStyle}>Loss Objective</label>
            <select
              id="loss-strategy"
              value={params.lossStrategy}
              onChange={(e) => setParam("lossStrategy", e.target.value)}
              style={{ ...inputStyle, appearance: "auto" }}
            >
              {LOSS_STRATEGIES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </div>

          {/* Learning rate */}
          <div>
            <label style={labelStyle}>
              Learning Rate: <strong>{params.learningRate}</strong>
            </label>
            <input
              id="learning-rate"
              type="range"
              min={0.01}
              max={0.3}
              step={0.01}
              value={params.learningRate}
              onChange={(e) => setParam("learningRate", parseFloat(e.target.value))}
              style={{ width: "100%", accentColor: "var(--teal)", cursor: "pointer", marginTop: 6 }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--slate)", marginTop: 2 }}>
              <span>0.01</span><span>0.30</span>
            </div>
          </div>

          {/* Max tree depth */}
          <div>
            <label style={labelStyle}>
              Max Tree Depth: <strong>{params.maxDepth}</strong>
            </label>
            <input
              id="max-depth"
              type="range"
              min={2}
              max={12}
              step={1}
              value={params.maxDepth}
              onChange={(e) => setParam("maxDepth", parseInt(e.target.value, 10))}
              style={{ width: "100%", accentColor: "var(--teal)", cursor: "pointer", marginTop: 6 }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--slate)", marginTop: 2 }}>
              <span>2</span><span>12</span>
            </div>
          </div>

          {/* Warning for no balancing */}
          {params.samplingStrategy === "None" && (
            <div
              style={{
                gridColumn: "1 / -1",
                background: "rgba(232, 93, 63, 0.08)",
                border: "1px solid rgba(232, 93, 63, 0.3)",
                borderRadius: 12,
                padding: "12px 16px",
                color: "var(--ember)",
                fontSize: 13
              }}
            >
              ⚠️ Disabling class balancing on imbalanced churn data will likely result in high accuracy but low recall. The model may learn to predict &quot;no churn&quot; for every account.
            </div>
          )}

          {/* Trigger button */}
          <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
            <button
              id="trigger-retraining-btn"
              className="button"
              onClick={() => onTrigger(params)}
              disabled={isPending || isLocked}
              style={{
                padding: "12px 28px",
                opacity: isPending || isLocked ? 0.6 : 1,
                cursor: isPending || isLocked ? "not-allowed" : "pointer"
              }}
            >
              {isPending ? "Running pipeline..." : isLocked ? "In progress..." : "🚀 Start Retraining"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
