"use client";

import { useState } from "react";

const STEPS = [
  {
    id: "data_extraction",
    label: "Data Extraction",
    icon: "🗄️",
    description: "Pulls customer-month feature snapshots from the database for the configured training window."
  },
  {
    id: "preprocessing",
    label: "Preprocessing",
    icon: "⚗️",
    description: "Applies the selected class-balancing strategy, such as SMOTE-ENN, to address churn class imbalance before training."
  },
  {
    id: "model_training",
    label: "Model Training",
    icon: "🤖",
    description: "Fits the XGBoost gradient-boosted tree ensemble using the configured loss objective and hyperparameters."
  },
  {
    id: "validation",
    label: "Validation",
    icon: "📊",
    description: "Runs sliding-window hold-out evaluation. Computes Accuracy, Precision, Recall, and PR-AUC."
  },
  {
    id: "completed",
    label: "Completed",
    icon: "✅",
    description: "Model is promoted if it meets the accuracy floor. Results are stored and visible in the run history."
  }
];

const EXPLAINER_SECTIONS = [
  {
    title: "Why Temporal Features?",
    color: "#2F9C95",
    content:
      "Customer behaviour changes month-to-month. A static snapshot misses trend signals. ChurnShield builds trailing delta features - usage decline %, support ticket velocity, payment failure windows - so the model learns trajectory, not just current state. A customer who dropped 42% usage over 3 months is far riskier than one with similarly low absolute usage who has been stable."
  },
  {
    title: "What is SMOTE-ENN?",
    color: "#E9B44C",
    content:
      "Churn datasets are severely imbalanced - typically 5-15% positive class. A naive model learns to always predict 'no churn' and still achieves 90% accuracy. SMOTE generates synthetic minority examples. ENN then cleans ambiguous samples near the boundary. Together they produce a balanced, noise-reduced training set that forces the model to learn genuine churn signals."
  },
  {
    title: "Why Recall & PR-AUC, not just Accuracy?",
    color: "#E85D3F",
    content:
      "On a 10% churn-rate dataset, a model with 90% accuracy may have 0% recall - it never predicts churn. For a CSM team, a missed churn can cost an entire contract. We optimize for recall within a precision budget. PR-AUC summarizes this trade-off across all decision thresholds and is the primary trust signal for imbalanced classification."
  },
  {
    title: "Sliding-Window Validation",
    color: "#071A1F",
    content:
      "Training on data up to month M, validating on M+1 and M+2 simulates real-world deployment drift. This catches seasonal patterns - Q4 expansion spend, Q1 budget cuts - that a random train/test split would leak. The 85% accuracy floor is evaluated on the hold-out validation window, never the training set."
  }
];

export function RetrainingExplainerModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Understand retraining"
        aria-label="Open retraining explainer"
        style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          border: "2px solid var(--teal)",
          background: "rgba(47, 156, 149, 0.12)",
          color: "var(--teal)",
          cursor: "pointer",
          fontWeight: "bold",
          fontSize: 15,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          transition: "all 0.2s"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "var(--teal)";
          e.currentTarget.style.color = "#fff";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "rgba(47, 156, 149, 0.12)";
          e.currentTarget.style.color = "var(--teal)";
        }}
      >
        ?
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(7, 26, 31, 0.72)",
            backdropFilter: "blur(6px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            animation: "rise 0.22s ease"
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "linear-gradient(160deg, #0f2a31 0%, #0a1e24 100%)",
              border: "1px solid rgba(47, 156, 149, 0.3)",
              borderRadius: 28,
              maxWidth: 840,
              width: "100%",
              maxHeight: "85vh",
              overflowY: "auto",
              padding: "36px",
              color: "#F4E9D8",
              boxShadow: "0 40px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(47,156,149,0.15)",
              position: "relative"
            }}
          >
            <button
              onClick={() => setOpen(false)}
              aria-label="Close retraining explainer"
              style={{
                position: "absolute",
                top: 20,
                right: 20,
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: "1px solid rgba(244,233,216,0.2)",
                background: "transparent",
                color: "rgba(244,233,216,0.7)",
                cursor: "pointer",
                fontSize: 18,
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              ×
            </button>

            <p style={{ color: "var(--teal)", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.14em", margin: 0 }}>
              Retraining Mechanics
            </p>
            <h2 style={{ fontSize: 26, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: "-0.04em", margin: "8px 0 4px" }}>
              How ChurnShield retraining works
            </h2>
            <p style={{ color: "rgba(244,233,216,0.6)", fontSize: 14, margin: "0 0 32px", lineHeight: 1.6 }}>
              Every monthly run goes through a controlled pipeline. Here is what happens under the hood.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 10, marginBottom: 28 }}>
              {STEPS.map((step) => (
                <div
                  key={step.id}
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(244,233,216,0.08)",
                    borderRadius: 18,
                    padding: 14,
                    minHeight: 120
                  }}
                >
                  <div style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: "rgba(47, 156, 149, 0.15)",
                    border: "1px solid rgba(47, 156, 149, 0.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 18,
                    marginBottom: 10
                  }}>
                    {step.icon}
                  </div>
                  <h3 style={{ margin: "0 0 6px", fontSize: 14, color: "#F4E9D8" }}>{step.label}</h3>
                  <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6, color: "rgba(244,233,216,0.68)" }}>
                    {step.description}
                  </p>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gap: 16 }}>
              {EXPLAINER_SECTIONS.map((section) => (
                <div
                  key={section.title}
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: `1px solid ${section.color}33`,
                    borderLeft: `4px solid ${section.color}`,
                    borderRadius: 16,
                    padding: "18px 20px"
                  }}
                >
                  <h3 style={{
                    margin: "0 0 8px",
                    fontSize: 15,
                    fontWeight: 800,
                    color: section.color,
                    fontFamily: "'Space Grotesk', sans-serif"
                  }}>
                    {section.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.7, color: "rgba(244,233,216,0.82)" }}>
                    {section.content}
                  </p>
                </div>
              ))}
            </div>

            <p style={{ marginTop: 28, fontSize: 12, color: "rgba(244,233,216,0.4)", textAlign: "center", borderTop: "1px solid rgba(244,233,216,0.1)", paddingTop: 16 }}>
              ChurnShield v1 uses deterministic TypeScript scoring that mirrors the intended ML pipeline - all metadata and evaluation criteria reflect the production model specification.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
