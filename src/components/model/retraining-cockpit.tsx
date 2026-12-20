"use client";

import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { percent } from "@/lib/format";
import { RetrainingConfigPanel, type RetrainingParams } from "@/components/model/retraining-config-panel";
import { RetrainingExplainerModal } from "@/components/model/retraining-explainer-modal";
import { RetrainingPipelineProgress } from "@/components/model/retraining-pipeline-progress";

type Run = {
  id: string;
  validationWindowStart: string;
  validationWindowEnd: string;
  accuracy: number;
  precision: number;
  recall: number;
  prAuc: number;
  passedAccuracyFloor: boolean;
  currentStep: string;
  progress: number;
  modelVersion?: {
    version: string;
    samplingStrategy: string;
    lossStrategy: string;
    minAccuracy: number;
  };
};

type Props = {
  initialRuns: Run[];
};

const statusTone = (passed?: boolean) => (passed ? "good" : "critical");

export function RetrainingCockpit({ initialRuns }: Props) {
  const [runs] = useState<Run[]>(initialRuns);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const latestRun = runs[0];
  const model = latestRun?.modelVersion;
  const isRunning = !!activeRunId;

  const triggerMutation = useMutation({
    mutationFn: (params: RetrainingParams) =>
      api.runRetraining({
        version: params.version,
        samplingStrategy: params.samplingStrategy,
        lossStrategy: params.lossStrategy,
        minAccuracy: params.minAccuracy,
        learningRate: params.learningRate,
        maxDepth: params.maxDepth
      }),
    onSuccess: (result) => {
      setActiveRunId(result.runId);
    }
  });

  const handleComplete = useCallback(() => {
    setActiveRunId(null);
    window.location.reload();
  }, []);

  return (
    <>
      <header className="page-header" style={{ alignItems: "stretch" }}>
        <div style={{ maxWidth: 900 }}>
          <p className="eyebrow">Sliding-window validation</p>
          <h1>Seasonality gets a vote. It does not get the wheel.</h1>
          <p className="lede">
            Monthly retraining runs keep the model above the 85% accuracy floor and expose precision, recall, and PR-AUC alongside accuracy.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <RetrainingExplainerModal />
          {!activeRunId && (
            <button
              className="button"
              onClick={() => {
                triggerMutation.mutate({
                  version: "temporal-xgb-v1",
                  samplingStrategy: "SMOTE-ENN minority cleanup metadata",
                  lossStrategy: "custom_loss_weighted_recall",
                  minAccuracy: 0.85,
                  learningRate: 0.1,
                  maxDepth: 6
                });
              }}
              disabled={triggerMutation.isPending || isRunning}
            >
              {triggerMutation.isPending ? "Launching..." : "Quick retrain"}
            </button>
          )}
        </div>
      </header>

      <section className="panel" style={{ marginBottom: 18, background: "linear-gradient(160deg, rgba(7,26,31,0.96), rgba(12,36,43,0.96))", color: "var(--canvas)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 14 }}>
          <div>
            <div className="eyebrow" style={{ color: "rgba(244,233,216,0.65)" }}>Active model</div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 800, marginTop: 6 }}>
              {model?.version ?? "No model yet"}
            </div>
            <div style={{ fontSize: 13, color: "rgba(244,233,216,0.72)", marginTop: 4 }}>
              Sampling {model?.samplingStrategy ?? "n/a"}
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ color: "rgba(244,233,216,0.65)" }}>Accuracy floor</div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 800, marginTop: 6 }}>
              {model ? percent(model.minAccuracy) : "85%"}
            </div>
            <div style={{ fontSize: 13, color: "rgba(244,233,216,0.72)", marginTop: 4 }}>
              Custom thresholds supported
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ color: "rgba(244,233,216,0.65)" }}>Latest status</div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 800, marginTop: 6 }}>
              {isRunning ? "Running" : latestRun ? "Complete" : "Idle"}
            </div>
            <div style={{ fontSize: 13, color: "rgba(244,233,216,0.72)", marginTop: 4 }}>
              {isRunning ? "Live pipeline is updating below" : "Ready for the next retraining pass"}
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ color: "rgba(244,233,216,0.65)" }}>Last validation</div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 800, marginTop: 6 }}>
              {latestRun ? `${latestRun.validationWindowStart} → ${latestRun.validationWindowEnd}` : "n/a"}
            </div>
            <div style={{ fontSize: 13, color: "rgba(244,233,216,0.72)", marginTop: 4 }}>
              {latestRun ? `${percent(latestRun.accuracy)} accuracy, ${percent(latestRun.recall)} recall` : "Awaiting a completed run"}
            </div>
          </div>
        </div>
      </section>

      {latestRun && !isRunning && (
        <section className="hero-card" style={{ marginBottom: 18 }}>
          <p className="eyebrow">Latest run</p>
          <h2>{latestRun.passedAccuracyFloor ? "Passed 85% minimum accuracy" : "Below accuracy floor - review recommended"}</h2>
          <p>
            Validation window {latestRun.validationWindowStart} → {latestRun.validationWindowEnd};{" "}
            accuracy {percent(latestRun.accuracy)}, recall {percent(latestRun.recall)}, PR-AUC {percent(latestRun.prAuc)}.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            <span className={`badge ${statusTone(latestRun.passedAccuracyFloor)}`}>{latestRun.passedAccuracyFloor ? "Production-safe" : "Needs review"}</span>
            <span className="badge low">Step {latestRun.currentStep.replace(/_/g, " ")}</span>
            <span className="badge medium">Progress {Math.round(latestRun.progress)}%</span>
          </div>
        </section>
      )}

      {activeRunId && <RetrainingPipelineProgress runId={activeRunId} onComplete={handleComplete} />}

      {triggerMutation.isError && (
        <div
          style={{
            marginBottom: 18,
            padding: "16px 20px",
            borderRadius: 14,
            background: "rgba(232, 93, 63, 0.08)",
            border: "1px solid rgba(232, 93, 63, 0.3)",
            color: "var(--ember)",
            fontWeight: "bold"
          }}
        >
          {(triggerMutation.error as Error).message}
        </div>
      )}

      <RetrainingConfigPanel
        onTrigger={(params) => triggerMutation.mutate(params)}
        isPending={triggerMutation.isPending}
        isLocked={isRunning}
      />

      <section className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", marginBottom: 10 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Run history</h2>
            <p className="muted" style={{ margin: 0 }}>Review recent validation windows and compare how the model evolved over time.</p>
          </div>
          <span className="badge low">{runs.length} runs</span>
        </div>
        {runs.length === 0 ? (
          <p className="muted">No retraining runs yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Validation Window</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>PR-AUC</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>{run.validationWindowStart} → {run.validationWindowEnd}</td>
                  <td>{percent(run.accuracy)}</td>
                  <td>{percent(run.precision)}</td>
                  <td>{percent(run.recall)}</td>
                  <td>{percent(run.prAuc)}</td>
                  <td>
                    <span className={`badge ${run.passedAccuracyFloor ? "good" : "critical"}`}>
                      {run.passedAccuracyFloor ? "Pass" : "Review"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
