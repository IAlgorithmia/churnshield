# ChurnShield — Implementation Plan v2 (Zero-Cost, Evidence-Backed)

> Supersedes the earlier auth-only plan. That plan is **done** (see §13). This plan turns ChurnShield from a polished demo into a real, measurable churn-ML platform that runs entirely on open-source software at **$0 infrastructure cost**.

---

## 0. Operating rules (for whoever implements this — human or AI agent)

1. **No invented numbers.** Every metric that appears in the UI, README or resume must be produced by a script that writes JSON/Markdown under `docs/benchmarks/` with the git SHA, random seed, dataset manifest hash and command used. No hard-coded "baseline metrics" in application code.
2. **No paid services, no cloud credentials, no telemetry.** Nothing in this plan may require a credit card. If a step seems to need one, stop and record the blocker in `docs/decisions/`.
3. **Open source only for core dependencies** (permissive licenses preferred: MIT/BSD/Apache-2.0/PostgreSQL). Avoid AGPL/SSPL/"source-available" components in the core path.
4. **Small PRs, one phase at a time.** Each phase ends with its acceptance checks passing in CI before the next begins.
5. **Honest scope.** At the end of every phase, update the README section *"What is real vs. simulated"*. If something is still simulated, it says so.
6. **Negative results are results.** If SMOTE-ENN or focal loss does not beat the baseline, publish that. The ablation table is the deliverable, not a particular winner.
7. **Secrets never enter git.** `.env.example` only. Add `gitleaks` to CI.
8. Pin runtimes: Node 22, Python 3.12, PostgreSQL 16. Lock all dependencies (`package-lock.json`; `uv.lock` or hashed `requirements.lock`).

---

## 1. Goals and constraints

**Goal.** A portfolio project that makes a recruiter or interviewer think "this person builds real systems and measures them", while exercising DSA, OS, DBMS and CN fundamentals in places where they are *naturally needed*, not bolted on.

| Constraint | Decision |
|---|---|
| Cost | $0. No AWS or any paid cloud. Everything runs with `docker compose up` on a laptop; CI uses free public-repo GitHub Actions. |
| Vendor dependency | Minimal. Every infra role has an open-source implementation (Postgres, nginx, Prometheus, Grafana, DuckDB). |
| Reliability/safety | Tenant isolation enforced in the database, durable jobs, atomic model promotion, checksummed artifacts, graceful degradation. |
| Quality > quantity | One deep project with evidence, not many shallow features. Cut lines in §12 say what to drop first. |
| Honesty | Resume claims map 1:1 to committed evidence (§11). |

---

## 2. Current state vs. gaps (from the README)

| Area | Today | Gap to close |
|---|---|---|
| Scoring | Deterministic TypeScript heuristic (`scoring-service.ts`) | Real trained model + calibrated probabilities |
| Imbalance / loss | "SMOTE-ENN", "focal loss" are metadata strings | Real implementations + ablation |
| Explainability | Heuristic "drivers" | Real SHAP (TreeExplainer) with additivity test |
| Retraining | In-process simulation; hard-coded metrics; status bug (`failed` at creation) | Durable worker, real sliding-window CV, champion–challenger |
| Data | CSV only, 8 demo customers | Public benchmark (KKBox) + deterministic synthetic generator |
| DB | SQLite, in-memory cache and rate limits | PostgreSQL, RLS, PG-backed queue/rate limits |
| CI | Uses legacy bootstrap, no migrations → may fail on clean DB | Migration-based CI, full-stack smoke test |
| Docker | Node 18, copies missing `public/`, legacy bootstrap | Multi-stage, non-root, migration-based, healthchecks |
| Auth | Implemented; PBKDF2-SHA512 at 1,000 iterations; token returned by register outside production | Argon2id + rehash-on-login; gate token exposure to test env only |
| Validation | Limited row-level numeric validation | Zod row schema + quarantine report |
| Repo hygiene | `tsconfig.tsbuildinfo` and `.agents/` state committed | Remove/ignore; keep repo tree recruiter-clean |

Items in the resume that **cannot be evidenced and must not be claimed**: AWS, Django, Keras/deep learning, Apache (httpd), "cut churn 20%", "cross-sell +15%", "85%+ accuracy" (accuracy is a misleading metric at low churn rates), "50K+ users" unless the sample manifest proves it.

---

## 3. Target architecture

```mermaid
flowchart LR
  B[Browser] --> N[nginx: TLS, gzip, limit_req, security headers]
  N --> W[Next.js web + route handlers - TypeScript]
  W -->|Prisma + RLS tenant tx| P[(PostgreSQL 16)]
  W -->|HMAC-signed HTTP, timeouts, retry+jitter, circuit breaker| M[FastAPI ml-service]
  M --> P
  K[Python worker: pipeline DAG] -->|SKIP LOCKED lease| P
  K --> A[(Artifact store: content-addressed, SHA-256)]
  M --> A
  P -.-> D[DuckDB + Parquet offline features]
  M -.->|/metrics| PR[Prometheus] --> G[Grafana]
```

### Components

| Component | Tech | Responsibility |
|---|---|---|
| `web` (existing `src/`) | Next.js, TypeScript, Prisma, NextAuth v4 | UI, auth, tenant-scoped API, job enqueue (transactional outbox) |
| `ml-service` (`ml/…/serving`) | FastAPI, Uvicorn, Pydantic | Online scoring, SHAP explanations, rules/cross-sell API, model card |
| `worker` (`ml/…/worker`) | Python 3.12 | Retraining pipeline, batch scoring, dataset processing, drift checks |
| Database | PostgreSQL 16 | System of record, job queue, model registry, RLS isolation |
| Offline data | DuckDB + Parquet | Out-of-core feature building on large public data |
| Proxy | nginx | TLS termination, compression, rate limiting, headers |
| Observability | Prometheus + Grafana (compose profile `obs`) | Queue depth, latency, drift, champion age |

### Technology decisions (write each as an ADR in `docs/adr/`)

| Decision | Chosen | Rejected and why |
|---|---|---|
| Cloud | None; compose-first | AWS: paid after credits; vendor lock-in |
| Queue | Postgres `FOR UPDATE SKIP LOCKED` | SQS (vendor), Kafka/RabbitMQ/Redis (extra moving part; no transactional outbox with domain writes) |
| Model family | LightGBM (+ logistic and heuristic baselines) | Keras/DL: rarely beats GBMs on tabular churn; exact tree SHAP is cheap. Sequence model is an optional stretch (§Phase 7) |
| ML API | FastAPI | Django: would duplicate schema ownership with Prisma; heavier for inference |
| Registry | Custom (Postgres + content-addressed files) | MLflow server: fine, but a custom registry demonstrates transactions/atomicity; optional MLflow export later |
| Offline compute | DuckDB + Parquet | Spark: needs cluster; unnecessary on one machine |
| Reverse proxy | nginx | Apache httpd: don't list Apache on the resume unless it is actually used |
| Artifacts | Local FS behind `ArtifactStore` interface | S3: vendor; interface leaves the door open |

### Repo additions (no move of existing `src/`)

```
ml/
  pyproject.toml, uv.lock
  churnshield_ml/
    contracts/    feature contract (JSON Schema + Pydantic), versioned
    adapters/     synth.py, kkbox.py, csv_upload.py
    features/     offline (DuckDB SQL), online (deque/prefix-sum), skew tests
    models/       lgbm_trainer.py, focal_loss.py, imbalance.py, calibration.py, baselines.py
    evaluation/   splits.py (rolling-origin + purge gap), metrics.py, bootstrap.py
    registry/     registry.py, artifacts.py (atomic, checksummed), promotion.py
    explain/      shap_explainer.py
    rules/        engine.py, rulesets/*.yaml, backtest.py
    drift/        psi.py, p2_quantile.py, monitor.py
    ds/           topk.py, quickselect.py, dag.py, reservoir.py
    serving/      app.py, auth.py (HMAC), schemas.py
    worker/       main.py, queue.py, executor.py, pipeline.py
  tests/  benchmarks/  config/gates.yaml
src/lib/{ds/lru-ttl-cache.ts, rate-limit/token-bucket.ts, http/circuit-breaker.ts,
         db/tenant-tx.ts, ml-client.ts}
deploy/{nginx, prometheus, grafana}
docs/{adr, benchmarks, architecture.md, model-card.md, datasheet.md, claims.md, runbook.md, cs-fundamentals.md}
Makefile   (up, down, test, bench, data.kkbox, data.synth, load)
```

---

## 4. Cost policy and hosting reality (checked December 2026 — re-verify before relying)

Design rule: **the product must not depend on any hosted free tier.** Free tiers change; several have recently degraded:

- **Render (free):** web services spin down after ~15 min idle, local files are lost on redeploy, free Postgres expires after 30 days, outbound SMTP ports are blocked, and free tier has no background-worker type → cannot host the worker + DB durably.
- **Oracle Always Free (Arm):** limits were reported cut to 2 OCPU / 12 GB with enforcement from 18 Aug 2026; over-limit instances were disabled, and capacity shortages are widely reported.
- **Hugging Face Spaces:** per current docs, Docker/Gradio Spaces that run on compute require a paid plan; only Static Spaces are free.
- **GitHub Actions / GHCR:** free for public repositories at the time of writing (verify before the project goes public).

**Demo strategy (all $0 and durable):**
1. `make up` brings up the full stack locally (primary, always works).
2. A 2–3 minute screen-recorded demo + GIF + screenshots in the README.
3. Benchmark reports and architecture docs rendered as Markdown in the repo (optionally GitHub Pages).
4. Optional: run on any VM you already own; never required.

---

## 5. Phases

Effort is in *focused days*. Total ≈ 40 days; the "application-ready" subset (Phases 0–4 + CI part of 6) is ≈ 28 days.

### Phase 0 — Truth and hygiene (1–2 days) · MUST

**Tasks**
- Fix retraining row initial status (`queued`, not `failed`); add a regression test for the polling flow.
- CI: replace the bootstrap step with `prisma migrate deploy`; remove `scripts/bootstrap-sqlite.py` and `db:bootstrap`.
- Dockerfile: Node 22, multi-stage, non-root, no Python, no dependence on a non-existent `public/`, entrypoint runs `prisma migrate deploy`. Compose passes `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`.
- Remove `tsconfig.tsbuildinfo` from VCS; move `.agents/` out of the repo tree (gitignore it, or relocate to `docs/dev-notes/`).
- Auth hardening: Argon2id (e.g. `@node-rs/argon2`) with transparent rehash on successful login; return the verification token from `/api/auth/register` only when `NODE_ENV === "test"`; rate-limit login/register/resend; use a single `AUTH_SECRET`; delete `APP_SESSION_SECRET`.
- CSV upload: Zod row schema with numeric ranges, per-row error report with line numbers, quarantine instead of silent defaults, row-count cap.
- Create `docs/claims.md` (§11) and the README section "What is real vs. simulated".

**Acceptance:** clean clone → `npm ci && npm run lint && npm test && npm run build` green in CI; `docker compose up` works from scratch; Playwright suite runs in CI.

### Phase 1 — Platform foundation: PostgreSQL, jobs, tenant isolation (5–7 days) · MUST

**Tasks**
1. Switch Prisma datasource to PostgreSQL 16; squash to a new baseline migration; compose `db` service with volume + healthcheck. `db:seed` refuses to run unless `ALLOW_DESTRUCTIVE_SEED=1`.
2. **Roles:** `churnshield_owner` (migrations) and `churnshield_app` (runtime, subject to RLS).
3. **Row-Level Security** on all tenant tables:
   `ENABLE` + `FORCE ROW LEVEL SECURITY`; policy `USING/WITH CHECK ("organizationId" = current_setting('app.org_id', true))`. Prisma client extension `withTenant(orgId, fn)` wraps every query in an interactive transaction that runs `set_config('app.org_id', $1, true)`. Document exceptions: login lookup (before tenant is known) via a narrow `SECURITY DEFINER` function; `Job` and `RateLimitBucket` are system tables without RLS (worker sets tenant context per job).
4. **Durable jobs:** `Job` table (`id, orgId, type, payload, status, priority, attempts, maxAttempts, runAfter, leaseUntil, lockedBy, idempotencyKey, lastError`), unique `(type, idempotencyKey)`. Enqueue in the **same transaction** as the domain row (transactional outbox). Worker claim:
   ```sql
   UPDATE "Job" SET status='running', "lockedBy"=$1, "leaseUntil"=now()+interval '60 seconds', attempts=attempts+1
   WHERE id = (SELECT id FROM "Job"
               WHERE (status IN ('queued','retry') OR (status='running' AND "leaseUntil"<now()))
                 AND "runAfter"<=now()
               ORDER BY priority DESC, "runAfter" LIMIT 1 FOR UPDATE SKIP LOCKED)
   RETURNING *;
   ```
   Heartbeat thread extends the lease; retries use exponential backoff with jitter; dead-letter after `maxAttempts`; SIGTERM finishes or releases the current job.
5. **DSA/CN in TS:** own `LruTtlCache` (hash map + doubly linked list, O(1) get/put/evict) replacing the `Map` cache; Postgres-backed token-bucket rate limiter (atomic `INSERT … ON CONFLICT DO UPDATE`) emitting `429` + `Retry-After`, replacing in-memory limits.
6. **DBMS:** keyset (cursor) pagination for `/api/customers`; `pg_trgm` GIN index for search; composite/partial indexes chosen from `EXPLAIN ANALYZE` at 100K and 1M `Score` rows; materialized view or summary table for dashboard KPIs refreshed after each scoring run.
7. Evidence: `docs/benchmarks/db-explain.md` (before/after plans and timings).

**Acceptance**
- RLS test suite: with the app role and *no* `WHERE organizationId` in the query, tenant A can read/write zero rows of tenant B.
- Concurrency test: 50 jobs, 4 workers → each job executed exactly once; `kill -9` a worker mid-job → job is reclaimed after the lease expires.
- LRU/token-bucket have property-based tests against naive reference models (fast-check).

### Phase 2 — Data and feature pipeline (5–7 days) · MUST

**Datasets**
- **Synthetic (default demo):** deterministic, seeded generator with a documented latent hazard process (usage decline, support tickets, payment failures, tenure, seasonality, noise) over 12–24 months, ~5–10% churn per cohort. Clearly labelled *synthetic* everywhere. Used for the demo workspace and load tests (up to 100K+ customers).
- **KKBox (public benchmark):** WSDM-KKBox churn data (members, transactions, optionally user_logs) obtained manually via Kaggle after accepting the competition rules. **Never commit raw data**; commit only the sampling script, a manifest (file hashes, sample size, seed) and a tiny fixture.
  - Label (KKBox definition): churn = no new subscription within 30 days after the membership expires. Build labels yourself from the transaction history for **≥ 6 monthly cutoffs** so sliding-window validation is real (the official train files only cover one or two cutoffs).
  - Sample: stratified, **≥ 100K members** (documents the "50K+" claim honestly).
  - Tier A = transactions + members (always). Tier B = add `user_logs` (very large — use DuckDB out-of-core reads filtered to sampled members; skip Tier B if disk/bandwidth is limiting).
- **Adapters** map each source into the versioned feature contract (existing monthly-snapshot columns plus optional `x_*` numeric extras and an optional `churned` label). Missing fields (e.g. NPS/tickets for KKBox) stay `NULL`; GBMs handle missing natively.

**Features (point-in-time correct, "as of cutoff")**: rolling 1/3/6-period mean, slope, min/max, volatility; deltas and ratios; recency; counts of cancels/payment failures; plan-change count; tenure; auto-renew state.

**Tasks**
- Offline features in DuckDB SQL → Parquet.
- **Online feature updater** (serving path) using a monotonic deque (rolling max/min), prefix sums (rolling sum/mean), Welford (variance) and EWMA.
- **Training–serving skew test:** property-based (Hypothesis) — online vs offline features equal within 1e-9 on thousands of random series.
- **Leakage tests:** mutating any record dated after the cutoff must not change features.
- Data validation gates (schema, null rates, ranges, duplicates, label-leak check, freshness) → persisted validation report shown on the Datasets page; failures stop the job with a clear reason.

**Acceptance:** `make data.kkbox SAMPLE=100000 SEED=7` is reproducible and documents peak RAM/disk; skew and leakage tests pass.

### Phase 3 — Training, evaluation, registry, champion–challenger (7–10 days) · MUST

**Evaluation protocol**
- **Rolling-origin (sliding-window) CV** with a purge gap equal to the label horizon; ≥ 5 folds; per-fold and aggregate results with bootstrap CIs.
- Metrics: **PR-AUC, recall@top-5%, precision@5%, lift@5%**, log loss, Brier, ECE. Accuracy is reported only as a secondary metric with an explicit note on class imbalance.

**Model/ablation grid** (all under identical splits and seeds):
1. Heuristic v0 (port the existing TS formula to Python as the baseline).
2. Logistic regression.
3. LightGBM (log loss).
4. LightGBM + class weights.
5. LightGBM + SMOTE-ENN (applied **inside the training fold only**).
6. LightGBM + **custom focal-loss objective** (analytic gradient/Hessian; finite-difference gradient-check test; clamp Hessian ≥ ε for stability).
7. Best of 3–6 + isotonic calibration fitted on a later time slice (focal loss distorts probabilities, so calibration is expected to matter).
Small seeded random search for hyperparameters; time-boxed.

**Registry (PostgreSQL + artifact store)**
- Tables: `ModelVersion` (algorithm, params, metrics JSON, feature-contract version, training window, artifact path + SHA-256, status `candidate|shadow|champion|retired|rejected`), `ModelSlot` (one row per org → current champion), `PipelineStageRun` (checkpoints), `DriftReport`.
- Artifact writes are atomic and durable: write to temp file in the target directory → `fsync` → `rename` → `fsync` directory. Loaders refuse artifacts whose SHA-256 does not match the registry.
- Auto-generated model card (data window, metrics with CIs, calibration plot, global SHAP summary, limitations).

**Pipeline DAG** (`ds/dag.py`): stages `extract → validate → features → {train variants} → evaluate → calibrate → explain → register` expressed as a DAG; Kahn's topological sort with cycle detection; independent stages run in a process pool; resume from the last successful stage after a crash.

**Champion–challenger**
- Gates in `config/gates.yaml` (set *after* the first real baseline run — never raise a floor just to make the UI look good): minimum recall@5% and PR-AUC floors; calibration (ECE) ceiling; no segment regressions beyond tolerance; data-quality gates passed.
- **Shadow replay:** challenger and champion score the most recent held-out window side by side.
- **Significance:** paired bootstrap on the PR-AUC difference; promote only if floors pass **and** the improvement is significant; ties keep the champion.
- **Atomic promotion/rollback:** single transaction with `SELECT … FOR UPDATE` on the `ModelSlot` row; partial unique index guarantees one champion per org; every change writes an `AuditEvent`.
- UI: the Retraining cockpit shows real stage progress, real metrics, gate pass/fail with reasons, and admin-only Promote/Rollback.

**Drift:** PSI per feature (quantile bins via own **P² streaming quantile estimator**), score-distribution drift; scheduled drift job enqueues retraining with a cool-down.

**Acceptance**
- `make bench` regenerates `docs/benchmarks/ablation.md` (seeded) — including results that do not favour SMOTE-ENN/focal loss, if that is what the data says.
- Two simultaneous promotions → exactly one wins.
- `kill -9` the worker mid-pipeline → run resumes from the last stage.
- No hard-coded metric baselines remain (add a CI grep check).

### Phase 4 — Serving, explainability and cross-sell (5–7 days) · MUST

**Tasks**
- **FastAPI `ml-service`:** `POST /v1/score`, `POST /v1/score:batch`, `POST /v1/recommendations`, `GET /v1/models/champion` (ETag), `/healthz`, `/readyz`, `/metrics`. OpenAPI → generated TS client (`openapi-typescript`) with contract tests.
- **Service auth:** HMAC-SHA256 over `method\npath\nsha256(body)\ntimestamp\nnonce`; reject skew > 60 s and replayed nonces.
- **Resilience:** timeouts, retry with exponential backoff + jitter (retry budget), circuit breaker in `src/lib/http/circuit-breaker.ts`. If the ML service is down, the UI serves the last stored scores with a banner (graceful degradation); the old heuristic remains only as an explicitly labelled `baseline-v0` fallback when no champion exists.
- **Batch scoring job:** writes scores, top-5 **SHAP** contributions, `modelVersionId` and a feature-vector hash per customer. Test: SHAP additivity (`base + Σφ = raw score`, tolerance 1e-6).
- **Flagging top 5%:** per scoring run, select `k = ceil(0.05·n)` with a threshold found by own quickselect (see §7), with a heap used for small-k dashboard lists.
- **Rules engine (cross-sell):** versioned YAML rulesets stored in the DB; declarative predicates compiled to a tree; deterministic priority/conflict resolution; evaluation returns a **trace** (rules fired, inputs, ruleset version). Churn-aware suppression uses the calibrated churn probability and the top SHAP driver (e.g. billing issue → recommend "save" action instead of upsell). Customer workbench gets a "Why this recommendation?" panel (SHAP bars + rule trace).
- **Backtest (offline):** upgrade event = next transaction with a higher plan price within 60 days (KKBox) or the synthetic equivalent. Report lift vs. base rate and vs. random with CIs in `docs/benchmarks/crosssell-backtest.md`. **No business-impact claims** (no "+15%") — only offline backtest results.

**Acceptance:** UI shows real model version, SHAP drivers and rule traces; OpenAPI contract tests green; backtest report committed.

### Phase 5 — CS-fundamentals hardening and measurement (4–6 days) · SHOULD

| Item | Work | Evidence |
|---|---|---|
| DSA | `ds/topk.py` (min-heap), `ds/quickselect.py` (introselect with fallback), benchmarks vs `sorted()`/`numpy.partition`; reservoir sampling for the drift reference sample | `docs/benchmarks/ds.md` with complexity discussion: for k ≈ 5% of n quickselect (O(n)) beats heap (O(n log k)); for small k the heap wins |
| OS | Training subprocess with `resource.setrlimit` (CPU/AS) + wall-clock timeout; container `mem_limit`/`cpus`; OOM-kill detection → job fails with reason; SIGTERM/SIGINT handling; atomic artifact writes (done in Phase 3) | `docs/cs-fundamentals.md` + tests (graceful shutdown, rlimit breach) |
| DBMS | Isolation experiment (concurrent promotions, lost-update demo vs `FOR UPDATE`); backup/restore script (`pg_dump` → restore → row-count checks) | `docs/benchmarks/db-concurrency.md`; CI restore test |
| CN | nginx: TLS (mkcert/self-signed locally), HTTP/2, gzip, upstream keep-alive, `limit_req`, CSP/HSTS headers, body-size limit = upload limit; `ETag`/`If-None-Match` on list/model endpoints; `Idempotency-Key` on POST create endpoints; `Retry-After` on 429 | Integration tests + `curl` transcripts in docs |
| Performance | Locust (MIT) load test: scoring and customer-list endpoints | `docs/benchmarks/load.md`: p50/p95/p99, throughput, error rate, hardware description. **Targets** (record actuals, don't claim targets): single score p95 < 50 ms; list p95 < 100 ms at 1M score rows |

### Phase 6 — CI/CD, observability, documentation, demo (4–6 days) · MUST

**CI/CD (GitHub Actions, public repo)**
- Jobs (path-filtered, cached, `concurrency` cancel): `web` (lint, `tsc`, Vitest), `ml` (ruff, mypy, pytest + Hypothesis), `compose-smoke` (build images with layer cache → bring up stack → migrate → seed synthetic data → Playwright against the real stack), `security` (`npm audit`, `pip-audit`, Trivy image scan, gitleaks), `release` (tag → publish images to GHCR).
- **Measure** wall-clock for "push → images built → stack healthy → smoke tests green" from the Actions history; use that real number on the resume.
- Dependabot or Renovate for updates.

**Observability (compose profile `obs`):** Prometheus scrape of `/metrics`; Grafana dashboards-as-code (queue depth, job latency, scoring p95, PSI, champion age). Structured JSON logs with request IDs and W3C `traceparent` propagation between web and ml-service.

**Documentation / presentation**
- README top: one-paragraph pitch, architecture diagram, benchmark table, demo GIF/video link, "What is real vs. simulated", `make up` quick start.
- `docs/adr/*` for every decision in §3; `docs/model-card.md`; `docs/datasheet.md` (dataset sources, licenses, label definition, limitations); `docs/runbook.md` (backup/restore, rollback, rotate secrets); `docs/cs-fundamentals.md`; `docs/claims.md`.
- 2–3 minute demo video: upload → validate → retrain → gates → promote → score → SHAP + rule trace → rollback.

**Acceptance:** fresh clone → `make up` → all services healthy; CI green with badges; every README number links to a benchmark file.

### Phase 7 — Stretch (only after Phases 0–6) · COULD

- Outbound webhooks for "new high-risk account" (HMAC-signed, retries with backoff, delivery log) — also closes the "no connectors" gap honestly.
- Small GRU/sequence model vs. LightGBM on monthly series. **List "deep learning" on the resume only if this is completed and reported honestly.**
- Optional MLflow export of runs; OpenTelemetry tracing; declarative partitioning of `FeatureSnapshot` by month (raw SQL migration).

---

## 6. ML specification summary

| Item | Specification |
|---|---|
| Unit of prediction | (customer, cutoff month) |
| Positive label | KKBox: no renewal within 30 days of expiry. Synthetic: generator's churn event within horizon |
| Primary metrics | PR-AUC, recall@5%, lift@5% (with bootstrap CIs) |
| Calibration | Isotonic on a later time slice; report ECE/Brier before/after |
| Splits | Rolling-origin, purge gap = label horizon, ≥ 5 folds |
| Imbalance methods compared | none, class weights, SMOTE-ENN (train fold only), focal loss |
| Explanations | SHAP TreeExplainer, top-5 per customer stored with model version and feature hash |
| Promotion | Floors + paired-bootstrap significance + shadow replay; ties keep champion |
| Reproducibility | Seeds, dataset manifest hash, git SHA, command recorded in every benchmark artifact |

---

## 7. CS-fundamentals map (each item sits on a real code path)

| Area | Where it appears | Phase |
|---|---|---|
| **DSA** | Min-heap and quickselect for top-5% flagging; monotonic deque / prefix sums / Welford for online features; LRU+TTL cache (hash map + doubly linked list); token bucket rate limiter; Kahn topological sort for the pipeline DAG; P² streaming quantiles for PSI; reservoir sampling | 1, 2, 3, 5 |
| **OS** | Process isolation + rlimits for training; signals and graceful shutdown; leases/heartbeats; atomic file writes with `fsync`+`rename`; memory ceilings with out-of-core DuckDB/Parquet | 1, 3, 5 |
| **DBMS** | PostgreSQL RLS; transactional outbox; `SKIP LOCKED` queue; row locks and isolation experiments; keyset pagination; partial/composite/GIN-trigram indexes with `EXPLAIN ANALYZE`; materialized KPIs; backup/restore | 1, 3, 5 |
| **CN** | nginx TLS/HTTP2/gzip; ETag + conditional GET; idempotency keys; 429/`Retry-After`; HMAC request signing with replay protection; timeouts, retries with jitter, circuit breaker; trace propagation | 4, 5, 6 |
| **Dev** | Typed OpenAPI contract + generated client; unit/property/e2e tests; CI/CD; observability; ADRs | all |

Rule: if a structure has no benchmark or test comparing it with a naive reference, it does not count.

---

## 8. Testing strategy

- **Unit:** Vitest (TS), pytest (Python).
- **Property-based:** fast-check (TS caches/limiters), Hypothesis (online-vs-offline features, DAG ordering, top-k/quickselect vs sort).
- **Security/isolation:** RLS cross-tenant tests, authorization matrix tests, HMAC replay tests.
- **Concurrency:** worker exactly-once, concurrent promotions, crash/resume.
- **Contract:** OpenAPI schema vs generated client.
- **ML sanity:** gradient check for focal loss, SHAP additivity, leakage and skew tests, determinism under fixed seeds.
- **E2E:** Playwright against the compose stack in CI.
- **Coverage:** gate on changed lines rather than a vanity global number.

---

## 9. Security and reliability checklist

- [ ] Argon2id password hashing with rehash-on-login; no tokens/passwords in logs or API responses outside tests.
- [ ] RLS enforced and tested; app DB role is not the table owner.
- [ ] Rate limits on auth, upload, retraining; request size limits at nginx and app.
- [ ] Upload validation with quarantine; no silent defaults for malformed numerics.
- [ ] Artifact checksums verified at load; model files are never unpickled from untrusted input (prefer LightGBM native text/model format).
- [ ] Containers run non-root; resource limits set; healthchecks defined.
- [ ] Dependency, image and secret scanning in CI.
- [ ] Backups are restore-tested, not just created.
- [ ] Graceful degradation when the ML service or worker is down.

---

## 10. Definition of done for the project

1. Fresh clone → `make up` works and seeds a synthetic workspace; `make bench` reproduces the ablation tables.
2. No simulated metrics anywhere in app code; the README "real vs. simulated" section lists only genuinely simulated pieces (e.g. the synthetic data).
3. CI is green and publishes images to GHCR.
4. `docs/claims.md` is complete and every resume number links to a committed artifact.
5. Demo video, architecture diagram and ADRs are in place.

---

## 11. Claims ledger (resume ↔ evidence)

| Resume clause | Evidence required before it may be used | Phase |
|---|---|---|
| Flags top 5% at-risk customers | `ablation.md`: recall@5% / lift@5% under rolling-origin CV on KKBox sample | 3 |
| Temporal features | Feature spec + leakage test + skew test | 2 |
| Custom focal-loss objective | `focal_loss.py` + gradient-check test + ablation row | 3 |
| SMOTE-ENN | Ablation row. Use the verb *evaluated* unless it measurably helped | 3 |
| Sliding-window CV | `splits.py` + per-fold table | 3 |
| Champion–challenger retraining loop | Promotion/rollback tests, UI gates, audit events | 3 |
| Durable job queue, atomic promotion | Concurrency + crash tests | 1, 3 |
| Dockerized CI/CD in < N min | Measured Actions run durations | 6 |
| Rules-based cross-sell REST API with SHAP/rule traces | API tests + stored traces + backtest report | 4 |
| Tenant isolation via PostgreSQL RLS | RLS test suite | 1 |
| p95 latency at R req/s | `load.md` with hardware description | 5 |
| $0 infrastructure | Compose + CI only; no cloud credentials in repo | 6 |
| Sample size ("≥ 100K members") | Sample manifest + hashes | 2 |
| **Removed (cannot be evidenced):** AWS, Django, Keras/deep learning, Apache, "cut churn 20%", "cross-sell +15%", "85%+ accuracy" | — | — |

---

## 12. Risks and cut lines

| Risk | Mitigation |
|---|---|
| KKBox download size / time | Tier A (transactions + members) only; sample aggressively; synthetic data covers the demo |
| Focal loss unstable in GBM | Clamp Hessian, small learning rate, gradient-check test; document if it does not help |
| RLS + Prisma complexity | Keep `withTenant` as the only DB entry point; if time-boxed, fall back to repository-level tenant filters + isolation tests (and drop the RLS resume clause) |
| Scope creep | Phases are ordered by recruiter value; follow the cut order below |

**Cut order if time is short (drop first → last):** Phase 7 → Prometheus/Grafana → KKBox Tier B → RLS (keep tenant tests) → quickselect/heap benchmarks → drift auto-retrain. **Never cut:** Phase 0, the Postgres job queue, the real training pipeline with ablation, champion–challenger, SHAP, CI smoke test, claims ledger.

---

## 13. Archived: auth/registration plan (status: DONE)

Implemented per the README: email/password registration with required verification, hashed single-use expiring tokens, Google/GitHub sign-in (when configured), demo role login, JWT sessions via NextAuth v4 with Prisma adapter, route/API session checks. Remaining auth work is folded into **Phase 0** (Argon2id, token exposure, rate limits, secret consolidation). Copy the old plan to `docs/archive/auth-plan.md` for history; do not migrate to Auth.js v5 unless a concrete need arises.
