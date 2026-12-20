# Claims ledger

This ledger follows §11 of the implementation plan. A resume clause is eligible only after its required artifact is committed and reviewed. Status is evaluated against the repository through P0-T06 (`bb74526b`); planned work and UI labels are not evidence.

## Evidence-gated resume claims

| Resume clause | Evidence required before it may be used | Phase | Current status |
|---|---|---:|---|
| Flags top 5% at-risk customers | `ablation.md`: recall@5% / lift@5% under rolling-origin CV on KKBox sample | 3 | Not eligible — no Phase 3 ablation evidence. |
| Temporal features | Feature spec + leakage test + skew test | 2 | Not eligible — no Phase 2 feature specification or tests. |
| Custom focal-loss objective | `focal_loss.py` + gradient-check test + ablation row | 3 | Not eligible — objective and evidence are not implemented. |
| SMOTE-ENN | Ablation row. Use the verb *evaluated* unless it measurably helped | 3 | Not eligible — current model labels are metadata; no ablation exists. |
| Sliding-window CV | `splits.py` + per-fold table | 3 | Not eligible — retraining progress is simulated, not cross-validation. |
| Champion–challenger retraining loop | Promotion/rollback tests, UI gates, audit events | 3 | Not eligible — no model promotion or rollback flow is implemented. |
| Durable job queue, atomic promotion | Concurrency + crash tests | 1, 3 | Not eligible — no durable queue or atomic promotion evidence exists. |
| Dockerized CI/CD in < N min | Measured Actions run durations | 6 | Not eligible — no measured Actions duration; Docker smoke is blocked in this environment. |
| Rules-based cross-sell REST API with SHAP/rule traces | API tests + stored traces + backtest report | 4 | Not eligible — current recommendations use deterministic formulas/rules; no SHAP traces or backtest report exists. |
| Tenant isolation via PostgreSQL RLS | RLS test suite | 1 | Not eligible — the current datasource is SQLite; PostgreSQL RLS is not implemented. |
| p95 latency at R req/s | `load.md` with hardware description | 5 | Not eligible — no load-test report or hardware evidence exists. |
| $0 infrastructure | Compose + CI only; no cloud credentials in repo | 6 | Not eligible — Compose/CI configuration exists, but the required deployment evidence has not passed verification. |
| Sample size ("≥ 100K members") | Sample manifest + hashes | 2 | Not eligible — no Phase 2 manifest/hash evidence has been produced. |
| **Removed (cannot be evidenced):** AWS, Django, Keras/deep learning, Apache, "cut churn 20%", "cross-sell +15%", "85%+ accuracy" | — | — | Removed — do not use these claims. |

## Current safe description

ChurnShield is a local/demo Next.js application using SQLite and Prisma. It has a CSV upload flow with Zod row validation, numeric bounds, a 10,000-data-row cap, and line-numbered quarantine reporting. Its churn scores, explanations, cross-sell recommendations, and retraining metrics are deterministic or simulated; they do not demonstrate model accuracy or business impact.

Evidence for the currently implemented behavior:

- [CSV validator](../src/services/dataset-validation.ts) and [validation tests](../src/services/dataset-validation.test.ts)
- [Dataset upload service](../src/services/dataset-service.ts) and [service tests](../src/services/dataset-service.test.ts)
- [Upload API report tests](../src/app/api/datasets/upload/route.test.ts)
- [Scoring implementation](../src/services/scoring-service.ts)
- [P0-T06 verification record](../implementation_progress.md)

## Evidence rules

- Do not infer model quality, business impact, sample size, latency, throughput, or deployment cost from UI values, seeded data, test counts, or configuration alone.
- For any future metric, commit the script-generated JSON/Markdown artifact with its Git SHA, random seed, dataset-manifest hash, and exact command, as required by plan §0.
- Report negative benchmark results; do not retain a claim merely because the implementation was designed to improve a metric.
