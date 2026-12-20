"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { percent } from "@/lib/format";
import { getRetrainingPollInterval } from "@/lib/retraining-status";

const PIPELINE_STEPS = [
  { id: "data_extraction", label: "Data Extraction", icon: "🗄️" },
  { id: "preprocessing", label: "Preprocessing", icon: "⚗️" },
  { id: "model_training", label: "Model Training", icon: "🤖" },
  { id: "validation", label: "Validation", icon: "📊" },
  { id: "completed", label: "Completed", icon: "✅" },
  { id: "failed", label: "Failed", icon: "❌" }
];

function getStepIndex(currentStep: string): number {
  return PIPELINE_STEPS.findIndex((s) => s.id === currentStep);
}

type Props = {
  runId: string;
  onComplete: () => void;
};

export function RetrainingPipelineProgress({ runId, onComplete }: Props) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const prevStatusRef = useRef<string>("running");

  const { data, isError } = useQuery({
    queryKey: ["retraining-status", runId],
    queryFn: () => api.getRetrainingStatus(runId),
    refetchInterval: (query) =>
      getRetrainingPollInterval(query.state.data?.run?.status),
    enabled: !!runId
  });

  const run = data?.run;

  // Auto-scroll terminal to bottom when new logs arrive
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [run?.logs]);

  // Notify parent when run completes
  useEffect(() => {
    if (run?.status === "completed" || run?.status === "failed") {
      if (prevStatusRef.current !== run.status) {
        prevStatusRef.current = run.status;
        setTimeout(onComplete, 1000);
      }
    }
  }, [run?.status, onComplete]);

  if (isError) {
    return (
      <div style={{ padding: "20px", color: "var(--ember)", fontWeight: "bold" }}>
        ⚠️ Could not fetch training status. Check server logs.
      </div>
    );
  }

  const currentStepIndex = getStepIndex(run?.currentStep ?? "data_extraction");
  const isFailed = run?.currentStep === "failed";
  const isCompleted = run?.currentStep === "completed";
  const progress = run?.progress ?? 0;

  return (
    <div className="panel" style={{ marginBottom: 18 }}>
      <h2 style={{ marginBottom: 20 }}>
        Live training pipeline
        {!isCompleted && !isFailed && (
          <span
            style={{
              display: "inline-block",
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "var(--ember)",
              marginLeft: 10,
              animation: "pulse 1.2s ease infinite",
              verticalAlign: "middle"
            }}
          />
        )}
      </h2>

      {/* Step indicators */}
      <div style={{ display: "flex", gap: 0, marginBottom: 24, overflowX: "auto" }}>
        {PIPELINE_STEPS.filter((s) => s.id !== "failed").map((step, i) => {
          const isDone = !isFailed && currentStepIndex > i;
          const isActive = !isFailed && currentStepIndex === i && !isCompleted;

          return (
            <div key={step.id} style={{ display: "flex", alignItems: "center", flex: i < 4 ? "1" : "0 0 auto" }}>
              {/* Step circle */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 60 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 18,
                    border: `2px solid ${isDone || isCompleted
                      ? "var(--teal)"
                      : isActive
                        ? "var(--gold)"
                        : "rgba(7,26,31,0.15)"}`,
                    background: isDone || isCompleted
                      ? "rgba(47, 156, 149, 0.15)"
                      : isActive
                        ? "rgba(233, 180, 76, 0.15)"
                        : "rgba(7,26,31,0.04)",
                    transition: "all 0.4s ease",
                    boxShadow: isActive ? "0 0 12px rgba(233, 180, 76, 0.4)" : "none"
                  }}
                >
                  {step.icon}
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: isActive ? 800 : 600,
                    color: isDone || isCompleted
                      ? "var(--teal)"
                      : isActive
                        ? "var(--gold)"
                        : "var(--slate)",
                    textAlign: "center",
                    maxWidth: 60,
                    lineHeight: 1.3
                  }}
                >
                  {step.label}
                </span>
              </div>

              {/* Connector line */}
              {i < PIPELINE_STEPS.filter(s => s.id !== "failed").length - 1 && (
                <div style={{ flex: 1, height: 2, marginBottom: 18, background: isDone ? "var(--teal)" : "rgba(7,26,31,0.1)", transition: "background 0.5s" }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6, color: "var(--slate)", fontWeight: 700 }}>
          <span>{isFailed ? "Pipeline failed" : isCompleted ? "Pipeline complete" : `Running: ${run?.currentStep?.replace(/_/g, " ") ?? "…"}`}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="score-bar" style={{ height: 14, borderRadius: 999 }}>
          <span style={{
            width: `${progress}%`,
            background: isFailed
              ? "var(--ember)"
              : isCompleted
                ? "var(--teal)"
                : "linear-gradient(90deg, var(--teal), var(--gold))",
            transition: "width 0.8s ease"
          }} />
        </div>
      </div>

      {/* Final metrics when done */}
      {isCompleted && run && (
        <div
          style={{
            background: run.passedAccuracyFloor ? "rgba(47, 156, 149, 0.08)" : "rgba(232, 93, 63, 0.08)",
            border: `1px solid ${run.passedAccuracyFloor ? "rgba(47,156,149,0.3)" : "rgba(232,93,63,0.3)"}`,
            borderRadius: 16,
            padding: "16px 20px",
            marginBottom: 20
          }}
        >
          <p style={{ margin: "0 0 12px", fontWeight: 800, color: run.passedAccuracyFloor ? "var(--teal)" : "var(--ember)" }}>
            {run.passedAccuracyFloor ? "✅ Model passed accuracy floor" : "⚠️ Model below accuracy floor — review recommended"}
          </p>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
            {[
              { label: "Accuracy", value: percent(run.accuracy) },
              { label: "Precision", value: percent(run.precision) },
              { label: "Recall", value: percent(run.recall) },
              { label: "PR-AUC", value: percent(run.prAuc) }
            ].map(({ label, value }) => (
              <div key={label}>
                <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--slate)", fontWeight: 700 }}>{label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: "-0.04em" }}>{value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Terminal log */}
      <div>
        <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--slate)", margin: "0 0 8px" }}>
          Training log output
        </p>
        <div
          ref={terminalRef}
          style={{
            background: "#071A1F",
            borderRadius: 14,
            padding: "16px 18px",
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: 12,
            lineHeight: 1.7,
            color: "#b8f0e6",
            maxHeight: 280,
            overflowY: "auto",
            whiteSpace: "pre-wrap",
            border: "1px solid rgba(47,156,149,0.2)"
          }}
        >
          {run?.logs
            ? run.logs.split("\n").map((line, i) => {
              const isError = line.includes("[FATAL") || line.includes("[WARNING");
              const isInfo = line.includes("[INFO]");
              return (
                <div
                  key={i}
                  style={{
                    color: isError
                      ? "#e85d3f"
                      : isInfo
                        ? "#b8f0e6"
                        : "rgba(184,240,230,0.6)"
                  }}
                >
                  {line}
                </div>
              );
            })
            : <span style={{ color: "rgba(184,240,230,0.4)" }}>Waiting for pipeline to start…</span>
          }
          {!isCompleted && !isFailed && (
            <div style={{ color: "var(--gold)", marginTop: 4 }}>
              <span style={{ animation: "blink 1s step-start infinite" }}>▋</span>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.8); }
        }
        @keyframes blink {
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
