# ChurnShield Implementation Progress

## HEADER

| Current phase | Current task | Last completed task | Next action | Last updated (date, model) |
|---|---|---|---|---|
| 0 — Truth and hygiene | P0-GATE — Phase 0 acceptance and verification (BLOCKED) | P0-T03 Docker Compose smoke — PASS locally on 2026-12-15 | Rotate exposed credentials; coordinate historical cleanup; add CI evidence on `release`; rerun the full gate. Do not merge/tag or start Phase 1 before it passes. | 2026-12-20, Copilot SDK in VS Code (model unspecified) |

## PROTOCOL

### WORK LOOP (every task)
a. Set the task IN_PROGRESS in the progress file BEFORE touching code.  
b. Write tests first for invariant-heavy logic (data structures, gates, loss gradients, rules, queue, RLS, HMAC); otherwise write tests alongside the code.  
c. Implement, then run the task's verification command.  
d. Mark DONE only if verification actually ran and passed; record the command plus a short result summary. "Should work" is not evidence.  
e. One commit per task, message "P1-T03: <summary>", on branch phase-N-<slug>. Never leave the tree broken after a task.  
f. Update the HEADER.

### PHASE GATE (end of every phase; do not start the next phase until it passes)
Run and record a "Phase N gate report" in the progress file: clean install, lint, typecheck, unit tests, relevant integration/e2e tests, build, docker compose smoke (when applicable), secrets scan, and each acceptance criterion with PASS/FAIL plus evidence. Also confirm: README "real vs simulated" updated, claims ledger updated, no stray TODO/FIXME for this phase.  
If anything FAILS: fix it and re-run the whole gate. If everything passes: merge the branch, tag phase-N-complete, update the HEADER, summarize in ≤10 lines, then STOP and wait for me to reply "proceed". (PAUSE_AFTER_PHASE = yes)

### HAND-OFF
- Update the progress file after every task, and sooner if a task is long.
- If you sense you're running low, stop at a clean point, commit with a "WIP:" prefix, and write a RESUME HERE note: exact next command, uncommitted changes, failing tests, gotchas.
- At the start of every session (including a different model): read plan §0 and the progress file fully, run git status, git log -10 and the test suite, reconcile any mismatch (the repo wins; log it), then continue from "Next action". Do not redo DONE tasks.
- Keep the progress file compact: a status table, not narrative. Collapse old session logs into one line each.

## ENVIRONMENT

| Item | Observed value / instruction |
|---|---|
| OS / shell | Windows; PowerShell. Use Windows paths and PowerShell-compatible commands. |
| Node.js | v22.12.0 (npm ci warns that existing `eslint-visitor-keys@5.0.1` requires Node `^22.13.0` or newer; commands passed) |
| npm | 10.9.0 |
| Python | 3.13.3 (plan requires Python 3.12; install/use 3.12 before Python-phase verification) |
| Git | 2.56.1.windows.2 |
| Docker | Docker Desktop 4.102.0 per-user WSL2 install succeeded; engine 29.10.1 and Compose v5.8.1. In this agent shell, add `%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin` to `PATH` (includes `docker-credential-desktop.exe`); `docker version` and health smoke passed. |
| Gitleaks | Gitleaks 8.30.1 installed via `winget`; staged-diff and non-ignored working-tree scans now return 0. Full history still returns 16 matches (14 generated `.next/` artifacts; 2 generic-api-key matches in `.env.local` lines 5/7 at historical commit `1c616208`). Values were not displayed. |
| Current branch at discovery | `feature/OauthAndRetraining`; must use `phase-N-<slug>` for implementation. |
| Dependency state | `node_modules` and locked dependencies installed; `smtp-server` 3.21.11 added as an exact dev dependency for the local Playwright mailbox. |
| Baseline tests | `npm test` — PASS, 14 files / 29 tests on resume (2026-12-09). |
| Project commands | `npm ci`; `npx prisma generate`; `npm run lint` (`eslint .`); `npx tsc --noEmit`; `npm test`; `npm run test:e2e`; `npm run build`. |
| Python test commands | To be added with the Python package; plan requires pytest, Hypothesis, Ruff, mypy. |
| Secrets / Docker validation | Docker Compose smoke passed with per-user Docker Desktop. Gitleaks is installed; current staged/tree checks are clean, but full history still has 16 findings requiring credential rotation/history cleanup. |

## TASKS

Statuses: TODO | IN_PROGRESS | DONE | BLOCKED | SKIPPED. `—` means no evidence yet.

### Phase 0 — Truth and hygiene (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P0-T00 | Create this resume file and shared Copilot instructions | DONE | — | `Test-Path implementation_progress.md; Test-Path .github/copilot-instructions.md` — both paths exist; created Phase 0 branch | `implementation_progress.md`, `.github/copilot-instructions.md` |
| P0-T01 | Fix retraining row initial status to `queued`; regression-test polling flow | DONE | P0-T00 | `npx prisma validate; npx prisma generate; npm test -- src/services/retraining-service.test.ts src/lib/retraining-status.test.ts; npx tsc --noEmit; npx eslint src/services/retraining-service.ts src/services/retraining-service.test.ts src/lib/retraining-status.ts src/lib/retraining-status.test.ts src/components/model/retraining-pipeline-progress.tsx` — PASS; 2 files / 6 tests, schema valid, typecheck/lint clean | `src/services/retraining-service.test.ts`, `src/lib/retraining-status.test.ts` |
| P0-T02 | Replace CI bootstrap with `prisma migrate deploy`; remove SQLite bootstrap script and `db:bootstrap` | DONE | P0-T00 | `DATABASE_URL=file:./dev.db npx prisma migrate deploy; npx prisma migrate status` — PASS, 2 migrations found / no pending; checked package manifest and `git grep` for removal | `.github/workflows/ci.yml`, `package.json` |
| P0-T03 | Upgrade Docker to Node 22 multi-stage/non-root; remove Python/missing `public`; migrate on entrypoint; pass required compose auth/app env | DONE | P0-T00 | Docker Desktop 4.102.0; `docker compose -p churnshield-phase0-gate build`; `up -d --wait --wait-timeout 240` — healthy; `GET /api/health` HTTP 200; `down` — PASS. Test volume retained. | `Dockerfile`, `docker-compose.yml`, `.dockerignore` |
| P0-T04 | Remove `tsconfig.tsbuildinfo` from VCS and ignore `.agents/` (or relocate it) | DONE | P0-T00 | `git rm --cached -r -- .agents; git rm --cached -- tsconfig.tsbuildinfo; git ls-files .agents tsconfig.tsbuildinfo; git check-ignore -v ...` — PASS, no tracked paths remain, both paths ignored, local copies retained | `.gitignore` |
| P0-T05 | Harden auth: Argon2id + rehash on login; test-only verification token; rate-limit login/register/resend; consolidate to `AUTH_SECRET`; remove `APP_SESSION_SECRET` | DONE | P0-T00 | `npm ci; npx prisma generate; npm run lint; npx tsc --noEmit; npm test` — PASS (14 files / 29 tests); `npm run build` — PASS; migrated/seeded isolated DB + `npx playwright test` — PASS (11 journeys) | `src/lib/auth-crypto.test.ts`, `src/services/password-service.test.ts`, auth route tests, `e2e/core-journeys.spec.ts`, local SMTP scripts |
| P0-T06 | Validate CSV rows with Zod/ranges, per-row line-number errors, quarantine invalid rows, cap row count | DONE | P0-T00 | Focused upload tests: PASS, 4 files / 11 tests; `npm test`: PASS, 18 files / 40 tests; `npm run lint`: PASS; `npx tsc --noEmit`: PASS | `src/services/dataset-validation.test.ts`, `src/services/dataset-service.test.ts`, `src/app/api/datasets/upload/route.test.ts`, `src/lib/api-client.test.ts` |
| P0-T07 | Create `docs/claims.md` and README “What is real vs. simulated” | DONE | P0-T00 | Manual §11 claim coverage/status review, README section verification, and staged whitespace check — PASS; docs-only change | `docs/claims.md`, `README.md` |
| P0-GATE | Run and record Phase 0 gate report; merge/tag only if every gate passes | BLOCKED | P0-T01–P0-T07 | Tests 18/40, lint/typecheck/build/E2E 11/11 and Docker smoke pass; staged/tree Gitleaks scans 0, full history has 16 findings; CI evidence unavailable | `implementation_progress.md` |

### Phase 1 — Platform foundation: PostgreSQL, jobs, tenant isolation (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P1-T01 | Switch Prisma to PostgreSQL 16, squash baseline migration, add healthy persistent compose DB, guard destructive seed | TODO | P0-GATE | `docker compose up -d db; npm run db:status; npm run db:seed` (negative guard too) | `prisma/`, `docker-compose.yml` |
| P1-T02 | Create migration-owner and runtime app roles | TODO | P1-T01 | PostgreSQL role privilege integration tests | Migration / role tests |
| P1-T03 | Enforce RLS on tenant tables; implement transaction-scoped `withTenant`; document narrow/system exceptions | TODO | P1-T02 | RLS cross-tenant integration suite | RLS test report |
| P1-T04 | Implement durable Job model, transactional outbox enqueue, SKIP LOCKED leases, heartbeats, retries/backoff, dead letters, graceful shutdown | TODO | P1-T01, P1-T02 | 50-job / 4-worker exactly-once and lease-reclaim tests | Queue tests / benchmark |
| P1-T05 | Implement and property-test O(1) LRU+TTL cache; replace Map cache | TODO | P1-T00 | `npm test` cache property suite | Cache test report |
| P1-T06 | Implement atomic PostgreSQL token bucket with 429/Retry-After; replace in-memory limits | TODO | P1-T01 | Rate-limit concurrency/integration tests | Rate-limit tests |
| P1-T07 | Implement customer keyset pagination, pg_trgm GIN search, evidence-based indexes, dashboard KPI summary refresh | TODO | P1-T01 | Pagination tests; `EXPLAIN ANALYZE` at 100K and 1M Score rows | `docs/benchmarks/db-explain.md` |
| P1-T08 | Record database before/after plans and timings | TODO | P1-T07 | `npm run bench` (to be defined) | `docs/benchmarks/db-explain.md` |
| P1-GATE | Run and record Phase 1 gate report; merge/tag only if every gate passes | TODO | P1-T01–P1-T08 | Full Phase 1 gate checklist below | `implementation_progress.md` |

### Phase 2 — Data and feature pipeline (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P2-T01 | Implement deterministic seeded synthetic hazard generator, manifests, labeling, and documented synthetic status | TODO | P1-GATE | `make data.synth` equivalent; determinism and size tests | Synthetic manifest / tests |
| P2-T02 | Implement manual KKBox Tier A adapter/sample and ≥6 monthly cutoff labels; hashes/seed/sample manifest; no raw data in git | TODO | P2-T04 | `make data.kkbox SAMPLE=100000 SEED=7` or PowerShell/Python equivalent | KKBox manifest |
| P2-T03 | Add optional Tier B user_logs adapter with DuckDB out-of-core filtering; skip when resources constrain | TODO | P2-T02 | Tier B adapter tests / peak-RAM-disk report | Tier B manifest |
| P2-T04 | Define/version feature contract; implement CSV, synthetic, KKBox adapters with explicit NULL optional values | TODO | P1-GATE | Adapter schema/contract tests | Contract fixture/tests |
| P2-T05 | Build point-in-time DuckDB offline features and Parquet output | TODO | P2-T04 | Offline feature tests | Feature fixtures |
| P2-T06 | Implement online monotonic deque, prefix-sum, Welford variance, EWMA updater | TODO | P2-T04 | Online feature unit/property tests | Online feature tests |
| P2-T07 | Prove online/offline parity to 1e-9 on thousands of randomized series | TODO | P2-T05, P2-T06 | `pytest` skew suite (Hypothesis) | Skew test output |
| P2-T08 | Prove no leakage when post-cutoff records are mutated | TODO | P2-T05 | `pytest` leakage suite | Leakage test output |
| P2-T09 | Implement schema/null/range/duplicate/label-leak/freshness gates, persisted reports, UI display, and fail-job reasons | TODO | P2-T04 | Validation gate integration tests | Validation report |
| P2-GATE | Run and record Phase 2 gate report; merge/tag only if every gate passes | TODO | P2-T01–P2-T09 | Full Phase 2 gate checklist below | `implementation_progress.md` |

### Phase 3 — Training, evaluation, registry, champion–challenger (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P3-T01 | Implement ≥5 rolling-origin folds with purge gap equal to horizon | TODO | P2-GATE | `pytest` split and leakage tests | Fold report |
| P3-T02 | Implement required metrics, per-fold/aggregate reporting, bootstrap confidence intervals | TODO | P3-T01 | Metric/reference tests | Evaluation tests |
| P3-T03 | Port heuristic baseline; implement logistic, LightGBM, class weights, train-fold-only SMOTE-ENN, focal loss + analytic gradient/Hessian and finite-difference test | TODO | P3-T01 | `pytest` model/gradient suite | Ablation outputs |
| P3-T04 | Implement later-slice isotonic calibration and small seeded/time-boxed search | TODO | P3-T03 | Calibration/determinism tests | Calibration report |
| P3-T05 | Implement PostgreSQL model registry, atomic/fsynced checksummed artifact store, verified loading, model card generation | TODO | P1-GATE, P3-T02 | Registry transaction/checksum tests | Model card / artifact tests |
| P3-T06 | Implement resumable Kahn DAG pipeline, cycle detection, process-pool independent stages, checkpoint resume | TODO | P3-T03, P3-T05 | DAG and crash/resume integration tests | Pipeline tests |
| P3-T07 | Implement configurable gates, shadow replay, paired bootstrap significance, atomic promotion/rollback, slot uniqueness and audit trail | TODO | P3-T05, P3-T06 | Concurrent promotion and rollback tests | Promotion tests |
| P3-T08 | Implement P² quantiles, PSI/score drift, scheduled retrain enqueue with cooldown | TODO | P1-T04, P3-T05 | Quantile/PSI/drift tests | Drift tests |
| P3-T09 | Generate ablation benchmark and CI guard against hard-coded metric baselines | TODO | P3-T01–P3-T04 | `make bench` equivalent; CI grep | `docs/benchmarks/ablation.md` |
| P3-GATE | Run and record Phase 3 gate report; merge/tag only if every gate passes | TODO | P3-T01–P3-T09 | Full Phase 3 gate checklist below | `implementation_progress.md` |

### Phase 4 — Serving, explainability and cross-sell (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P4-T01 | Implement FastAPI score/batch/recommendations/champion/health/readiness/metrics endpoints and generated OpenAPI TypeScript client | TODO | P3-GATE | Contract and endpoint tests | OpenAPI contract tests |
| P4-T02 | Implement HMAC-SHA256 request signing, timestamp skew and nonce replay rejection | TODO | P4-T01 | HMAC signature/replay tests | Auth test output |
| P4-T03 | Add ML client timeout/retry budget/jitter/circuit breaker and stored-score graceful degradation; label baseline-v0 fallback | TODO | P4-T01 | Resilience/integration tests | Resilience test output |
| P4-T04 | Implement batch scoring with top-5 SHAP contributions, model version, vector hash; test additivity tolerance 1e-6 | TODO | P3-T05, P4-T01 | SHAP additivity tests | Scoring tests |
| P4-T05 | Implement own quickselect for 5% threshold plus heap for small-k dashboard lists | TODO | P4-T04 | Property tests vs sort/reference | Top-k tests |
| P4-T06 | Implement versioned YAML ruleset storage/compiler, deterministic priority/conflicts, trace output, churn-aware suppression, workbench explanation panel | TODO | P4-T01, P4-T04 | Rule engine/API/UI tests | Rule trace tests |
| P4-T07 | Implement upgrade-event backtest with confidence intervals and committed report; make no business-impact claims | TODO | P2-T02, P4-T06 | Backtest regeneration command | `docs/benchmarks/crosssell-backtest.md` |
| P4-GATE | Run and record Phase 4 gate report; merge/tag only if every gate passes | TODO | P4-T01–P4-T07 | Full Phase 4 gate checklist below | `implementation_progress.md` |

### Phase 5 — CS-fundamentals hardening and measurement (SHOULD)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P5-T01 | Implement and benchmark heap, introselect/fallback, reservoir sampling against reference approaches | TODO | P4-GATE | `pytest` properties; `make bench` equivalent | `docs/benchmarks/ds.md` |
| P5-T02 | Add subprocess CPU/address-space limits, wall timeout, container resource limits, OOM reason, signal handling, atomic artifact writes | TODO | P3-T05, P3-T06 | OS/resource/shutdown tests | `docs/cs-fundamentals.md` |
| P5-T03 | Demonstrate concurrent promotion isolation and backup/restore with row checks | TODO | P3-T07, P1-T01 | PostgreSQL integration/restore test | `docs/benchmarks/db-concurrency.md` |
| P5-T04 | Configure nginx TLS/HTTP2/gzip/keep-alive/limits/security headers/body cap; ETag, idempotency, Retry-After | TODO | P4-GATE | Integration tests and curl transcripts | `deploy/nginx/`, docs |
| P5-T05 | Add Locust scoring/customer-list load tests and report actuals with hardware (no invented targets) | TODO | P4-GATE | Locust command | `docs/benchmarks/load.md` |
| P5-GATE | Run and record Phase 5 gate report; merge/tag only if every gate passes | TODO | P5-T01–P5-T05 | Full Phase 5 gate checklist below | `implementation_progress.md` |

### Phase 6 — CI/CD, observability, documentation, demo (MUST)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P6-T01 | Build path-filtered/cached/concurrency-controlled web, ML, compose-smoke, and security CI jobs; changed-line coverage gate | TODO | P5-GATE | GitHub Actions run; clean clone workflow | `.github/workflows/` |
| P6-T02 | Add audit, pip-audit, Trivy, gitleaks, Dependabot/Renovate; release images to GHCR | TODO | P6-T01 | Security workflow / scanner output | Actions logs |
| P6-T03 | Measure actual Actions push-to-healthy-smoke wall clock | TODO | P6-T01 | Actions run history | Claims ledger evidence |
| P6-T04 | Add Prometheus/Grafana profile, dashboards-as-code, JSON logs, request IDs, W3C trace propagation | TODO | P4-T01, P5-GATE | Compose obs profile smoke | Dashboard/config tests |
| P6-T05 | Complete ADRs, model card, datasheet, runbook, CS fundamentals, claims ledger, architecture/README/quick start and real-vs-simulated status | TODO | P0-T07, P3-T05, P4-T07 | Link/claims validation | `docs/` |
| P6-T06 | Produce 2–3 minute end-to-end demo video | TODO | P4-GATE | Review complete demo | README media link |
| P6-GATE | Run and record Phase 6 gate report; merge/tag only if every gate passes | TODO | P6-T01–P6-T06 | Full Phase 6 gate checklist below | `implementation_progress.md` |

### Phase 7 — Stretch (COULD; only after Phases 0–6)

| ID | Task | Status | Dependencies | Verification command | Evidence |
|---|---|---|---|---|---|
| P7-T01 | Optional signed outbound webhooks with retry/backoff and delivery log | TODO | P6-GATE | Webhook signature/retry tests | Webhook test output |
| P7-T02 | Optional GRU/sequence model comparison vs LightGBM, reported honestly | TODO | P6-GATE | Seeded model evaluation | Benchmark report |
| P7-T03 | Optional MLflow export, OpenTelemetry tracing, and/or monthly FeatureSnapshot partitioning | TODO | P6-GATE | Feature-specific integration tests | `docs/` evidence |
| P7-GATE | Optional stretch gate; do not begin before Phase 6 passes | TODO | P7-T01–P7-T03 | Applicable focused tests and evidence | `implementation_progress.md` |

## PHASE GATES

### Phase 0 acceptance
- [ ] clean clone → `npm ci && npm run lint && npm test && npm run build` green in CI; `docker compose up` works from scratch; Playwright suite runs in CI.

### Phase 1 acceptance
- [ ] RLS test suite: with the app role and *no* `WHERE organizationId` in the query, tenant A can read/write zero rows of tenant B.
- [ ] Concurrency test: 50 jobs, 4 workers → each job executed exactly once; `kill -9` a worker mid-job → job is reclaimed after the lease expires.
- [ ] LRU/token-bucket have property-based tests against naive reference models (fast-check).

### Phase 2 acceptance
- [ ] `make data.kkbox SAMPLE=100000 SEED=7` is reproducible and documents peak RAM/disk; skew and leakage tests pass.

### Phase 3 acceptance
- [ ] `make bench` regenerates `docs/benchmarks/ablation.md` (seeded) — including results that do not favour SMOTE-ENN/focal loss, if that is what the data says.
- [ ] Two simultaneous promotions → exactly one wins.
- [ ] `kill -9` the worker mid-pipeline → run resumes from the last stage.
- [ ] No hard-coded metric baselines remain (add a CI grep check).

### Phase 4 acceptance
- [ ] UI shows real model version, SHAP drivers and rule traces; OpenAPI contract tests green; backtest report committed.

### Phase 5 acceptance / evidence criteria
- [ ] `docs/benchmarks/ds.md` with complexity discussion: for k ≈ 5% of n quickselect (O(n)) beats heap (O(n log k)); for small k the heap wins.
- [ ] `docs/cs-fundamentals.md` + tests (graceful shutdown, rlimit breach).
- [ ] `docs/benchmarks/db-concurrency.md`; CI restore test.
- [ ] Integration tests + `curl` transcripts in docs.
- [ ] `docs/benchmarks/load.md`: p50/p95/p99, throughput, error rate, hardware description. **Targets** (record actuals, don't claim targets): single score p95 < 50 ms; list p95 < 100 ms at 1M score rows

### Phase 6 acceptance
- [ ] fresh clone → `make up` → all services healthy; CI green with badges; every README number links to a benchmark file.

### Phase 7
- [ ] Stretch only after Phases 0–6; no plan-level acceptance criterion.

### Phase 0 gate report — 2026-12-15 recheck — BLOCKED

| Check | Result | Command / evidence |
|---|---|---|
| Clean install | PASS | `npm ci` — 403 packages installed; Node 22.12 engine warning; npm reported 26 audit advisories (2 low, 8 moderate, 9 high, 7 critical). Install exited successfully. |
| Prisma client | PASS | `npx prisma generate` — Prisma Client 6.9.0 generated. |
| Lint | PASS | `npm run lint` — ESLint clean on 2026-12-15. |
| Typecheck | PASS | `npx tsc --noEmit` — exit 0 on 2026-12-15. |
| Unit/integration tests | PASS | `npm test` — 18 files / 40 tests passed on 2026-12-15. |
| Production build | PASS | `npm run build` — Prisma Client generated and Next.js 15.5.19 production build succeeded on 2026-12-15. |
| Browser E2E | PASS locally; CI NOT VERIFIED | Fresh isolated SQLite migrations + seed; `npm run test:e2e` with `CI=1` — 11/11 passed on 2026-12-15. Temporary `prisma/phase0-gate-20261215.db` removed. |
| Docker Compose smoke | PASS | Docker Desktop 4.102.0 per-user WSL2 install; image build succeeded with `.env*` excluded from build context; isolated Compose service became healthy; `GET /api/health` returned HTTP 200; project container/network stopped afterward, isolated test volume retained. |
| Secrets scan | BLOCKED / historical findings | Gitleaks 8.30.1 `git --redact` scan: 16 historical matches (2 generic-api-key patterns in tracked `.env.local` at commit `1c616208`, lines 5/7; remaining matches in generated `.next/` history). After staging deletions for `.env`, `.env.local`, and `.next/`, `git --staged --redact` and a snapshot of non-ignored working-tree files each report 0. Secret values were never displayed. |
| Phase TODO/FIXME check | PASS | `rg TODO|FIXME` over P0-T06/T07 source, tests, and claims doc — no matches. |
| README real/simulated section | PASS | `README.md` contains “What is real vs. simulated”; implementation boundaries and CSV validation status are documented. |
| Claims ledger | PASS | `docs/claims.md` covers every §11 clause, marks unsupported claims ineligible, and preserves removed claims. |

| Phase 0 acceptance criterion | Result | Evidence |
|---|---|---|
| Clean clone → `npm ci && npm run lint && npm test && npm run build` green in CI | PARTIAL / CI NOT VERIFIED | Local clean install evidence is from 2026-12-11; lint, tests, and build re-passed locally 2026-12-15. Remote has no `phase-0-truth-and-hygiene` ref, and Actions listing returned no runs/workflows. |
| `docker compose up` works from scratch | PASS | Docker image built; isolated project reached healthy status; `/api/health` returned HTTP 200; container/network stopped afterward. |
| Playwright suite runs in CI | PARTIAL / CI NOT VERIFIED | All 11 journeys passed locally against the isolated migrated/seeded SQLite database on 2026-12-15; remote phase branch/workflow run is unavailable. |

**Gate decision:** BLOCKED. Docker smoke now passes locally. Do not publish, merge, or tag this phase branch while credential patterns remain in reachable history. Revoke/rotate exposed credentials, coordinate repository-history cleanup, obtain CI evidence, and rerun the complete gate. Do not begin Phase 1.

## DECISIONS & ASSUMPTIONS

| Date | Decision / assumption | Rationale / impact |
|---|---|---|
| 2026-12-09 | Treat modified tracked files and untracked sample route present at discovery as pre-existing user work; preserve them. | `git status`: `.env.local`, `README.md`, `implementation_plan.md`, `src/components/model/dataset-uploader.tsx`, `src/app/api/datasets/sample/`. |
| 2026-12-09 | Phase 0 implementation is next; no feature code changed during baseline inspection. | Plan marks Phase 0 MUST; user says proceed after Step 1. |
| 2026-12-09 | Use PowerShell equivalents where the plan says Make; Docker-dependent tasks cannot be verified until Docker is installed. | Windows environment; `docker` command not found. No claim of passing container gates. |
| 2026-12-09 | Model identifier unavailable; recorded runtime identity as Copilot SDK in VS Code (model unspecified). | Avoid inventing model metadata. |
| 2026-12-09 | Add `queued` to Prisma `RunStatus`; no SQL migration is required for SQLite's `TEXT` status column. | Existing migration defines `RetrainingRun.status TEXT NOT NULL`; enum values are enforced by the generated client. |
| 2026-12-09 | Baseline and focused Prisma/Vitest commands modified tracked `prisma/dev.db`; `tsc --noEmit` modified tracked `tsconfig.tsbuildinfo`. | Both were absent from the initial dirty status; preserve/handle them in P0-T04 rather than discard user state. |
| 2026-12-09 | Work on P0-T03 before deleting the legacy bootstrap helper so Docker no longer references a removed script. | The Docker entrypoint and script removal are tightly coupled; P0-T03 has no true dependency on P0-T02. |
| 2026-12-09 | Docker implementation is present but its build/smoke verification is BLOCKED by missing Docker; do not claim the container acceptance criterion passes. | Static Dockerfile/Compose inspection only; `docker` was not found in PATH. |
| 2026-12-15 | Docker Desktop per-user install on WSL2 is operational; P0-T03 Compose smoke passed. | Docker image built after excluding `.env*` from the build context; service reached healthy and returned HTTP 200; isolated test container and network were stopped. |
| 2026-12-09 | README was already an extensive uncommitted rewrite at discovery; directly related bootstrap/retraining/Docker statements are corrected in the working file but will not be staged wholesale. | Preserve the user's pre-existing README edits; only stage independently scoped files in task commits. |
| 2026-12-11 | Production E2E uses a local SMTP mailbox; CI creates AUTH_SECRET before build and API responses omit verification tokens. | Standalone launcher copies `.next/static`, resolves SQLite URLs against `prisma/`, disables test-mailbox STARTTLS, decodes quoted-printable mail, and uses `127.0.0.1` for IPv4/redirects. Final suite passed 11/11 without retries. |
| 2026-12-11 | Clean install requires explicit `npx prisma generate` before typecheck/tests; `npm ci` itself passed with a Node engine warning. | First post-install typecheck/tests failed only because generated Prisma Client was absent; after generation, typecheck and all 29 unit/integration tests passed. |
| 2026-12-11 | Existing generated `.next/` output, Playwright artifacts, `.env.local`, databases, and pre-existing README rewrite are not task-scoped. | Preserve them; stage only P0-T05 files and the discrete README hunks for this task. |
| 2026-12-11 | P0-T06 uses a 10,000 data-row cap and explicit numeric bounds: MRR 0–1e9, usage 0–1e6, usage delta -100–1,000%, support 0–10,000, tenure 0–1,200 months, payment failures 0–90, NPS 0–100. | Plan requires numeric ranges but specifies none; UI states the cap and that blank optional counts default to 0 (blank NPS is unset). Malformed and out-of-range values are quarantined. |
| 2026-12-11 | P0-T07 marks all future ML, performance, deployment-cost, and sample-size resume clauses ineligible until their §11 evidence exists. | Current UI labels and planned work are not evidence; removed claims remain explicitly prohibited. |

## BLOCKERS/OPEN QUESTIONS

| Item | Status | Details / attempted action |
|---|---|---|
| Historical credentials | BLOCKED | Redacted Gitleaks history scan found 16 matches, including generic-api-key patterns at `.env.local` lines 5/7 in commit `1c616208`; treat the Google/GitHub OAuth secrets as exposed. Other matches are historical generated `.next/` artifacts. Current local `.env`, `.env.local`, and `.next/` copies remain intact but are untracked/ignored. A sanitized snapshot was published without that history; existing remote refs still require coordinated cleanup and credential rotation. |
| Phase 0 CI acceptance | BLOCKED | Local tests/lint/typecheck/build and Docker smoke passed; E2E 11/11 evidence is from 2026-12-15. Sanitized project is on `release`; no CI run evidence is recorded. Remote `main` still has no `.github/workflows/ci.yml`. |
| Remote branch layout | PARTIAL | `release` has the verified project state; `develop` and `master` are empty. Removed obsolete remote feature/snapshot refs and stale local feature/backup refs. Browser settings were not accessible (GitHub returned Page not found) and `gh` CLI is unavailable, so `main` remains until GitHub default is switched to `master`. |
| Plan runtime mismatch | OPEN | Installed Python is 3.13.3; plan pins Python 3.12. Use/install 3.12 for Python phase verification. |
| Git worktree | OPEN | Current branch remains `phase-0-truth-and-hygiene`. Preserve local `.env`, `.env.local`, `.next/`, and pending edits to README, implementation plan, uploader, and sample route. The modified `prisma/dev.db` was deliberately excluded from the published snapshot; do not discard it. |
| `make` | OPEN | PowerShell environment; use equivalent npm/PowerShell/Python scripts, not a Linux-only Makefile. |

## EVIDENCE INDEX

| Evidence | Command / source | Git SHA |
|---|---|---|
| Baseline unit suite: PASS, 8 files / 16 tests | `npm test` | `cdf34eb9` |
| Retraining queued/polling regression: PASS, 2 files / 6 tests | `npx prisma validate; npx prisma generate; npm test -- src/services/retraining-service.test.ts src/lib/retraining-status.test.ts; npx tsc --noEmit; npx eslint ...` | `669c384` (pre-task commit) |
| Migration-based CI database step: PASS, 2 migrations / no pending; legacy command/script refs removed | `DATABASE_URL=file:./dev.db npx prisma migrate deploy; npx prisma migrate status` plus package/file/reference checks | `29c961e` |
| Hygiene: `.agents/` and `tsconfig.tsbuildinfo` no longer tracked; ignored; local copies remain | `git ls-files .agents tsconfig.tsbuildinfo; git check-ignore -v ...` | `3356b5d` |
| Baseline branch/history/status | `git status --short --branch`; `git log -10 --oneline` (2 commits exist) | `cdf34eb9` |
| Tool inventory | `node --version`; `npm --version`; `python --version`; `git --version`; `docker --version` (unavailable) | `cdf34eb9` |
| Resume baseline unit suite: PASS, 14 files / 29 tests | `npm test` | `79fafb08` (dirty worktree) |
| P0-T05 clean install/lint/typecheck/unit/build: PASS; unit suite 14 files / 29 tests | `npm ci; npx prisma generate; npm run lint; npx tsc --noEmit; DATABASE_URL=file:./phase0-e2e.db npm test; npm run build` | `322ed294` |
| Production browser journeys: PASS, 11/11; registration email captured and verified, production response omits verification token | `DATABASE_URL=file:./phase0-e2e.db; npm run db:seed; CI=1 npx playwright test` | `322ed294` |
| P0-T06 focused upload tests: PASS, 4 files / 11 tests; full suite: PASS, 18 files / 40 tests; lint and typecheck: PASS; staged task diff whitespace check: PASS | `npm test -- src/services/dataset-validation.test.ts src/services/dataset-service.test.ts src/app/api/datasets/upload/route.test.ts src/lib/api-client.test.ts; npm test; npm run lint; npx tsc --noEmit; git diff --cached --check` | `bb74526b` |
| P0-T07 claims ledger and README scope section: PASS; all §11 clause labels present; claims conservatively marked against current evidence; staged docs whitespace check: PASS | Manual PowerShell cross-check against `implementation_plan.md`; `Select-String` README heading check; `git diff --cached --check -- README.md docs/claims.md` | `c19360a` |
| Phase 0 local gate: clean install, Prisma generate, lint, typecheck, unit 18/40, production build: PASS; Playwright: PASS 11/11 | PowerShell: `npm ci; npx prisma generate; npm run lint; npx tsc --noEmit; npm test; npm run build`; set isolated `DATABASE_URL`, migrate/seed, then `CI=1 npm run test:e2e` | `c19360a` |
| Phase 0 Docker Compose smoke and secrets scan: BLOCKED; CI acceptance not verified | `Get-Command docker; Get-Command gitleaks`; `docker compose build/up/ps` and `gitleaks detect` not run because tools unavailable | `c19360a` |
| Remote CI evidence unavailable: local phase branch has no matching `origin` ref | `git -C X:\git_world\ChurnShield ls-remote --heads origin phase-0-truth-and-hygiene` returned no refs; GitHub Actions listing returned zero runs/workflows | `c19360a` |
| Gate recheck 2026-12-15: tests 18/40, lint, typecheck, build, E2E 11/11, Docker Compose image/health PASS; Gitleaks staged and non-ignored tree PASS (0); full history FAIL (16 findings) | `npm test; npm run lint; npx tsc --noEmit; npm run build`; isolated DB migration/seed + `CI=1 npm run test:e2e`; `docker compose -p churnshield-phase0-gate build/up/down` + HTTP health; redacted Gitleaks scans | `e069bc45` |
| Local secret/build files removed from index without deleting copies; `.next/` ignored; `.env.example` explicitly allow-listed | `git rm --cached -- .env .env.local; git rm --cached -r -- .next; git check-ignore -v ...; git ls-files -- .env .env.local .next` | `e069bc45` |
| 2026-12-20 sanitized publication candidate: Gitleaks directory scan 0; unit tests 18 files / 40 tests, lint, typecheck, and production build PASS. Snapshot excludes `.env`, `.env.local`, `.next/`, and the local `prisma/dev.db` modification; includes `.env.example`; pushed without secret-bearing phase history. | `npm test; npm run lint; npx tsc --noEmit; npm run build; gitleaks dir <snapshot> --redact`; verified remote ref with `git ls-remote` | `ddafac5d` |
| 2026-12-20 requested branch layout: `release` contains current sanitized project; `develop` and `master` have empty trees; obsolete remote feature/snapshot refs and local feature/backup refs removed after verification. `main` retained because GitHub default-branch setting was inaccessible. | `git ls-remote --heads origin`; `git branch -vv`; inspect tree at each ref; verify Gitleaks on `release` snapshot | `release` tip SHA recorded after push |

## SESSION LOG

| Date | Session summary |
|---|---|
| 2026-12-09 | Read full plan/README, inspected package/CI/Docker; baseline `npm test` passed 8 files / 16 tests; created `phase-0-truth-and-hygiene`, progress protocol and shared instructions. |
| 2026-12-11 | P0-T05 `322ed294`, P0-T06 `bb74526b`, and P0-T07 `c19360a` committed; T06 tests 18/40, lint/typecheck pass; T07 adds the §11 claims ledger and real-vs-simulated README. Phase 0 local install, tests, lint, typecheck, build, and E2E pass; gate BLOCKED by unavailable Docker/gitleaks and missing CI evidence. |
| 2026-12-15 | Re-ran tests (18/40), lint, typecheck, build, and Playwright (11/11); installed Gitleaks 8.30.1. Commit `e069bc45` removes `.env`, `.env.local`, and `.next/` from tracking (local copies intact), ignores `.next/`, allow-lists `.env.example`, and excludes env files from Docker context; staged/tree scans 0, full history still has 16 matches including historical OAuth-secret patterns. Per-user Docker Compose build and health smoke PASS; CI branch/workflow unavailable remotely. |
| 2026-12-20 | Initially published the verified sanitized snapshot as `phase-0-sanitized-snapshot` because remote `main` was only the initial commit while the other existing refs were older feature histories; moved project state to the requested `release` and created empty `develop`/`master`. Removed obsolete remote feature/snapshot and stale local feature/backup refs after verifying release; retained `main` because browser settings returned Page not found and `gh` CLI was unavailable. Phase 0 remains blocked pending credential rotation/history cleanup and CI evidence. |

## RESUME HERE

P0-T06 (`bb74526b`) and P0-T07 (`c19360a`) are committed. Sanitized project snapshot is on `origin/release`; `origin/develop` and `origin/master` are empty-tree branches. Obsolete remote feature/snapshot and stale local feature/backup refs were removed after release verification. `origin/main` remains at the initial commit because GitHub default-branch settings were inaccessible; switch the default to `master` in repository Settings, then delete `main` if that is still the desired layout. The release tree excludes historical secret-bearing ancestry, `.env`, `.env.local`, `.next/`, and the local database modification; it includes `.env.example`. Snapshot tests 18/40, lint, typecheck, production build, and Gitleaks content scan passed. Local copies of `.env`, `.env.local`, and `.next/` remain intact. Historical scan still has 16 findings, including OAuth-secret patterns at `.env.local` lines 5/7 in commit `1c616208`; rotate exposed credentials and coordinate history cleanup. `main` still lacks CI workflow/evidence. Preserve local dirty README, implementation-plan, uploader, sample-route, and database changes. The current checked-out local worktree remains on `phase-0-truth-and-hygiene` to avoid disturbing those edits; do not merge/tag or start Phase 1.
