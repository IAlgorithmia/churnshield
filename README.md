# ChurnShield

ChurnShield is a multi-role churn and cross-sell command center for customer-success and revenue teams. It brings customer risk ranking, plain-language score drivers, recommended follow-up work, dataset uploads, and model-monitoring screens into one web application.

> **Scope note:** This repository is a local/demo application, not a production churn-ML platform. Scoring is a deterministic TypeScript heuristic and retraining is an in-process simulation; there is no trained XGBoost model, Python ML service, SHAP implementation, CRM connector, or durable job queue behind the UI.

## What is implemented

- Organization-scoped accounts, users, datasets, temporal feature snapshots, model metadata, scoring runs, scores, explanations, recommendations, actions, retraining runs, and audit events.
- A dashboard with latest-run KPIs, the highest-risk accounts, expansion recommendations, an action preview, and a retraining-floor indicator.
- A paginated customer risk queue with search, risk-tier, segment, and owner filters; each account has a detail workbench with score drivers, feature history, recommendations, and actions.
- CSV dataset upload, sample CSV download, upload history, and download of processed feature snapshots as CSV.
- An action board with owner filtering and open / in-progress / complete stages. Completing an action requires an outcome.
- A retraining cockpit with configurable metadata, simulated pipeline progress, validation metrics, and run history.
- Email/password registration with required email verification, optional Google and GitHub sign-in, and four seeded demo roles.
- Route-level session checks, role checks for upload/retraining, organization-scoped data access, audit records for key mutations, and in-memory upload/retraining rate limits.

Features described in planning notes—such as measured churn reduction, real ML training, actual SHAP values, external data connectors, and production model promotion—are goals or UI narrative, not currently delivered capabilities.

## What is real vs. simulated

| Area | Real in this local demo | Simulated or not implemented |
|---|---|---|
| Application and persistence | Next.js routes, role checks, email verification, and Prisma-backed records run against SQLite. | This is not a multi-instance production deployment; rate limits and cache are in memory. |
| Data ingestion | CSV uploads validate headers and rows, enforce numeric ranges and a 10,000-row cap, and report invalid rows by line number. Valid rows are persisted and scored; quarantined rows are excluded. | CSV is the only ingestion path. No CRM, billing, support, or product-analytics connector is present. |
| Churn scoring | A deterministic TypeScript heuristic produces scores from stored feature snapshots. | No trained XGBoost or other ML model is loaded or trained; scores are not validated predictions. |
| Explanations and cross-sell | The app generates deterministic feature summaries and rule/formula-based recommendations. | Explanations are not SHAP values, and no churn reduction or cross-sell lift has been measured. |
| Retraining | The UI and API persist run metadata and expose run status. | Progress and metrics are simulated in-process; no training data is extracted, no model is fit, and no durable worker queue or promotion flow is implemented. |
| Infrastructure | Local SQLite, CI configuration, and Docker/Compose configuration are present. | Docker/Compose smoke has not been verified in this environment; PostgreSQL/RLS and production deployment are not implemented. |

No business-impact, model-quality, sample-size, latency, or throughput result is claimed without the committed evidence described in the [claims ledger](./docs/claims.md).

## Technology and runtime

| Area | Implementation |
|---|---|
| Application | Next.js App Router, TypeScript, React |
| API | Next.js Route Handlers in the same application |
| UI | Custom components and global CSS/design tokens |
| Client data/mutations | TanStack Query; server-rendered initial page data where used |
| Database access | Prisma ORM |
| Database | SQLite (`prisma/dev.db` by default) |
| Authentication | NextAuth.js v4, Prisma adapter, JWT sessions, credentials plus optional Google/GitHub |
| Validation | Zod at selected API boundaries; PapaParse for CSV |
| Email | Nodemailer SMTP; Playwright uses a local test mailbox |
| Unit/integration tests | Vitest |
| Browser tests | Playwright, Chromium project |
| Lint/type checks | ESLint / Next.js build |

The package manifest pins Prisma and `@prisma/client` to 6.9.0. The installed build verified during this README refresh used Next.js 15.5.19; the package range is `^15.3.3`. CI uses Node.js 22. Node.js 22 is the recommended development runtime.

## Application structure

```text
src/
  app/
    (authenticated)/         Dashboard, customer queue/workbench, datasets,
                              actions, retraining, and settings pages
    api/                     REST-style route handlers
    login/                   Credentials, OAuth, and demo sign-in
    register/                Workspace registration
    verify-email/            Email verification redirect
  components/
    customers/                Customer filters, workbench actions, action board
    dashboard/                KPI, action-preview, and cross-sell panels
    model/                    Dataset and retraining interfaces
    shell/                    Navigation, role switcher, application shell
    ui/                       Shared UI elements
  lib/                        Auth/session, Prisma, API helpers, email,
                              formatting, cache, and rate-limit utilities
  repositories/               Tenant-aware Prisma query helpers
  services/                   Customer, action, dataset, scoring, dashboard,
                              audit, and retraining business logic
  types/                      NextAuth type augmentation
prisma/
  schema.prisma               Data model and SQLite datasource
  migrations/                 Initial schema and authentication migration
  seed.ts                     Destructive demo-data reset and seed
e2e/                          Playwright end-to-end journeys
.agents/                      Project agent definitions, skills, plans, and
                              historical workflow state/reports
.github/workflows/ci.yml      GitHub Actions build/test workflow
```

Other root configuration includes `package.json`/`package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore`, `.env.example`, and `implementation_plan.md`. The checked-in `tsconfig.tsbuildinfo` is generated TypeScript incremental-build state.

## Pages and workflows

The root `/` redirects to `/dashboard`. The protected application pages are:

| Route | Purpose |
|---|---|
| `/dashboard` | Latest scoring-run KPIs, top-risk preview, model-trust panel, cross-sell preview, and action queue |
| `/customers` | Searchable/filterable risk queue; reads only the tenant's latest scoring run |
| `/customers/[id]` | Account workbench with churn score/confidence, driver cards, snapshot history, recommendation, and actions |
| `/datasets` | CSV upload, sample download, dataset history, and processed-data download |
| `/actions` | Owner-filtered Kanban-style action board |
| `/retraining` | Model settings, simulated retraining progress, metrics, and run history |
| `/settings` | Current organization/user/role and latest model metadata |
| `/login` | Credentials, configured OAuth providers, and seeded demo-user shortcuts |
| `/register` | Organization and admin-user registration |
| `/verify-email?token=...` | Consumes an email verification token and redirects to login |

At widths up to 900px, the sidebar navigation is replaced by a fixed bottom navigation and the customer table/action columns adapt to cards or a single column. The visual system is defined in `src/app/globals.css` with ink, canvas, ember, teal, gold, and slate tokens.

## API routes

Unless noted, application data endpoints require a valid session and operate in the session user's organization. Error responses use `{ "error": { "message": "..." } }`.

| Method and path | Behavior |
|---|---|
| `GET /api/health` | Public database connectivity check; returns 200 when connected and a generic 503 response otherwise |
| `GET /api/dashboard/summary` | Tenant dashboard summary; in-memory cache with a 60-second TTL |
| `GET /api/customers` | Customer scores with `riskTier`, `segment`, `query`, `ownerId`, `page`, and `pageSize` filters |
| `GET /api/customers/[id]` | Tenant-scoped customer details, latest score, explanations, and recommendations |
| `GET /api/actions` | Actions with `status`, `ownerId`, and `type` filters; defaults CSMs to their own actions |
| `POST /api/actions` | Creates an action (`save`, `cross_sell`, or `research`) |
| `PATCH /api/actions/[id]` | Updates action status/outcome; owner, admin, or revenue leader may update it |
| `GET /api/datasets` | Lists datasets for the organization |
| `POST /api/datasets/upload` | Validates and processes a CSV; admin or data scientist only |
| `GET /api/datasets/sample` | Downloads the sample CSV; admin or data scientist only |
| `GET /api/datasets/[id]/download` | Downloads tenant-scoped feature snapshots as CSV |
| `GET /api/retraining` | Lists tenant retraining runs |
| `POST /api/retraining/run` | Starts a simulated run; admin or data scientist only |
| `GET /api/retraining/status?runId=...` | Reads a tenant-scoped retraining run |
| `GET`, `POST /api/auth/[...nextauth]` | NextAuth.js handlers |
| `POST /api/auth/register` | Creates a new organization/admin and sends or logs a verification link |
| `POST /api/auth/resend-verification` | Sends another verification link for an unverified email |
| `GET /api/auth/verify-email?token=...` | API-form verification endpoint; redirects to login |

The middleware protects the application pages (not API routes); each protected API handler therefore performs its own session check. Registration, verification, NextAuth callbacks, and the health endpoint are public flows.

## Data model

The Prisma schema defines these models:

- **Organization** and **User**: tenant and member records. Roles are `admin`, `revenue_leader`, `csm`, and `data_scientist`.
- **Account** and **EmailVerificationToken**: OAuth adapter records and hashed, expiring email-verification tokens.
- **Dataset** and **FeatureSnapshot**: uploaded dataset metadata and customer-month feature rows.
- **Customer**: organization-scoped external ID, name, segment, owner, MRR, and status.
- **ModelVersion**, **ScoringRun**, and **Score**: model/config metadata and tenant-scoped scoring outputs.
- **Explanation** and **Recommendation**: score drivers and cross-sell fit/rules.
- **Action**: owner-assigned save, cross-sell, or research task, with status, due date, and optional outcome.
- **RetrainingRun**: training/validation windows, accuracy, precision, recall, PR-AUC, floor result, progress, and logs.
- **AuditEvent**: tenant, optional actor, event/entity identifiers, JSON-serialized metadata, and timestamp.

Enums include dataset/customer/run statuses, customer segments, four risk tiers, explanation direction, recommendation status, action types, and action statuses. The schema includes organization-oriented indexes and uniqueness constraints, including unique customer external IDs within an organization and one snapshot per customer/month.

## Scoring and retraining behavior

### Scoring

Dataset processing creates or updates customers and monthly snapshots, scores each usable row, creates three explanation records, and adds a recommendation. Scoring uses `src/services/scoring-service.ts`; these scores are deterministic heuristics, not model inference:

- Usage decline, support-ticket volume, NPS, payment failures, and tenure stability contribute weighted terms to a churn probability.
- The output is rounded to two decimals and clamped to `0.04–0.96`.
- Risk tiers are `critical >= 0.80`, `high >= 0.60`, `medium >= 0.35`, otherwise `low`.
- Top-risk selection ranks the current upload's scores and flags `ceil(5% of rows)`, with at least one row when there are scores.
- Explanation rows cover usage change, recent support tickets, and payment failures. They are descriptive heuristic drivers, not SHAP values.
- Cross-sell scores use usage growth, tenure, payment failures, and a high-churn suppression rule. Recommendations are named by segment (enterprise insights pack or automation add-on).

The implemented churn formula is:

```text
usageRisk       = max(0, -usageDeltaPct) / 55
ticketRisk      = min(1, supportTickets30d / 12)
npsRisk         = 0.35 when NPS is null, otherwise max(0, 60 - NPS) / 80
tenureStability = min(0.18, tenureMonths / 180)
billingRisk     = min(1, paymentFailures90d / 3)
raw             = 0.16 + usageRisk*0.34 + ticketRisk*0.20 + npsRisk*0.14
                       + billingRisk*0.18 - tenureStability
probability     = round(raw, 2), clamped to [0.04, 0.96]
confidence      = 0.78 + min(0.14, tenureMonths / 300)
```

For cross-sell, churn probability `>= 0.80` returns `0.22`; otherwise the service computes `0.34 + max(0, usageDeltaPct)/100 + tenureMonths/72 - paymentFailures90d*0.1`, rounds to two decimals, and clamps to `[0.08, 0.94]`. At high churn risk, the upload path records the `save_before_expand` rule.

The seed data is a fixed demo scenario with four pre-verified users, eight customers, three months of snapshots per customer, one scoring run, explanations, recommendations, two actions, and two historical retraining runs.

### CSV contract

Required headers are:

```text
customer_id, customer_name, segment, mrr, snapshot_month,
usage_30d, usage_delta_pct
```

Optional headers are `support_tickets_30d`, `tenure_months`, `payment_failures_90d`, and `nps`. The UI provides a two-row sample file. Blank optional counts default to zero (blank NPS remains null); malformed or out-of-range values quarantine that row rather than being coerced. MRR must be 0–1,000,000,000; usage must be 0–1,000,000; usage delta must be -100–1,000%; support tickets 0–10,000; tenure 0–1,200 months; payment failures 0–90; and NPS 0–100. Segments are normalized to `smb`, `mid_market`, or `enterprise`; `snapshot_month` must be a valid `YYYY-MM` month. The upload accepts at most 10,000 data rows and reports quarantined physical CSV line numbers. Re-uploading the same customer/month updates that feature snapshot. File-size limits come from `MAX_UPLOAD_MB` (default 10 MB), and the route enforces a per-organization in-memory limit of 10 uploads per hour.

### Retraining

The UI presents data extraction, preprocessing, model training, and sliding-window validation stages and reports accuracy, precision, recall, PR-AUC, and a configurable accuracy floor. Defaults are model `temporal-xgb-v1`, SMOTE-ENN metadata, `custom_loss_weighted_recall`, an 85% floor, learning rate `0.1`, and max depth `6`. The simulated windows are fixed in the service to training `2025-12`–`2026-04` and validation `2026-05`; progress advances through 10%, 40%, 70%, 90%, and 100% with delays. Its baseline metric values and adjustments are hard-coded; no training data is extracted and no ML model is fit. It runs in the web process rather than a worker. The API has an in-memory limit of five retraining requests per organization per hour.

New retraining rows start as `queued`; the status poller continues through queued/running states and stops only on `completed` or `failed`. The retraining workflow is still a simulation: no training data is extracted and no model is fit.

## Authentication and authorization

- New credentials use Argon2id; existing PBKDF2-SHA512 hashes are verified and transparently rehashed after a successful verified-user login.
- Registration validates name, organization name, email, password length (8–200 characters), and confirmation. It creates an admin in a new organization and requires email verification.
- Verification tokens are random, stored as SHA-256 hashes, expire after 24 hours by default, and are one-use.
- Google and GitHub providers appear only when their client ID and secret are configured. The sign-in callback requires an email and a provider-reported verified-email flag.
- Demo users are pre-verified and use `password123`; the sidebar role switcher signs in as the corresponding seeded demo account.
- The session facade re-reads the user and organization from Prisma. Protected pages redirect to `/login`; API handlers return 401 when no valid session is present.
- Dataset upload and retraining are limited to admins and data scientists. Action updates are allowed for the action owner, admins, and revenue leaders. CSM action lists default to that CSM's own records.
- Rate limiting and dashboard caching use in-process `Map` objects. They are not shared across instances and reset when the process restarts.

SMTP host, port, and sender must be configured for registration/resend outside tests. Verification tokens are not logged and are returned by registration only in the test environment.

## Setup

Prerequisites: Node.js 22 and npm.

1. Install the locked dependencies:

   ```bash
   npm ci
   ```

2. Copy `.env.example` to `.env.local` and set at least:

   ```dotenv
   DATABASE_URL="file:./dev.db"
   AUTH_SECRET="<long random secret>"
   AUTH_URL="http://localhost:3000"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   MAX_UPLOAD_MB="10"
   ```

   `file:./dev.db` is resolved relative to the Prisma schema and points to `prisma/dev.db`. Generate a local secret with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Apply Prisma migrations and populate the demo workspace:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:3000`.

Demo accounts (all use `password123`):

| Role | Email |
|---|---|
| CSM | `csm@churnshield.test` |
| Revenue leader | `revenue@churnshield.test` |
| Data scientist | `data@churnshield.test` |
| Admin | `admin@churnshield.test` |

### Optional integrations

Set both Google variables to enable Google sign-in:

```dotenv
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

Set both GitHub variables to enable GitHub sign-in:

```dotenv
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
```

For SMTP delivery, configure `SMTP_HOST`, `SMTP_PORT` (587 by default), `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Registration and resend fail explicitly when SMTP host, port, or sender is missing; verification links are never logged. `NEXT_PUBLIC_APP_URL` is used to construct verification links.

`AUTH_SECRET` is the single session/authentication secret used by NextAuth and middleware. Set it consistently alongside `AUTH_URL` and `NEXT_PUBLIC_APP_URL`.

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Run Next.js in development mode |
| `npm run build` | Generate Prisma Client and create a production Next.js build |
| `npm run start` | Start the production build |
| `npm run lint` | Run the configured Next.js ESLint checks |
| `npm test` | Run Vitest unit/integration tests |
| `npm run test:e2e` | Run Playwright end-to-end journeys |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Run `prisma migrate dev` |
| `npm run db:status` | Show Prisma migration status |
| `npm run db:seed` | Clear and recreate the demo data |
| `npx playwright install chromium` | Install the browser used by the Playwright project |

Run `npm run build` before `npm run test:e2e`. Playwright starts a local SMTP mailbox and the production standalone server automatically; registration tests read the verification link from that mailbox, so the production API never returns a verification token. Seed a disposable database before running browser tests.

### Database cautions

- **`npm run db:seed` is destructive.** It deletes rows from the application tables before recreating the single demo organization. Use it only with a disposable development/test database.
- Use Prisma migrations to create or update the SQLite schema. CI uses `prisma migrate deploy`; local development can use `npm run db:migrate`.
- The migration history is `prisma/migrations/0_init/` plus `prisma/migrations/20260706061052_auth_migration/`. The database inspected while preparing this README reported both migrations applied.
- SQLite is the configured provider. There is no checked-in PostgreSQL datasource/deployment configuration.

## Tests and verification

The Vitest suite covers deterministic scoring, customer latest-run scoping, action authorization, database connectivity, rate limiting, password/token hashing, email verification, CSV validation/quarantine, dataset upload persistence, API reporting, and the health endpoint. `e2e/core-journeys.spec.ts` covers login/logout, registration/verification, access redirects, and core dashboard/customer/retraining/dataset/action/settings journeys.

Verification performed while refreshing this README:

- `npm ci` — **passed** (Node.js 22.12 emitted an existing engine warning for `eslint-visitor-keys` requiring Node.js 22.13 or newer).
- `npx prisma generate`, `npm run lint`, and `npx tsc --noEmit` — **passed**.
- `npm test` — **passed, 18 files / 40 tests** at commit `bb74526b`.
- `npm run build` — **passed**.
- `npx playwright test` — **passed, 11 journeys** against a migrated and seeded disposable SQLite database with local SMTP capture.
- Docker/Compose smoke — **not run**, because Docker is unavailable in the verification environment.

## CI

`.github/workflows/ci.yml` runs on pushes to `main`/`master` and pull requests using Node.js 22. Its steps are `npm ci`, Prisma client generation, migration deployment, seed, lint, unit tests, creation of an ephemeral test auth secret, production build, browser installation, and SMTP-backed Playwright journeys.

## Docker status

`docker-compose.yml` defines one web service on port 3000 with a named SQLite volume and `/api/health` health check. The Dockerfile uses a Node 22 Alpine multi-stage build, runs as a non-root user, and applies Prisma migrations at startup. Compose passes `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_URL`, and `MAX_UPLOAD_MB`.

Docker/Compose changes have not yet been smoke-tested in this environment because Docker is unavailable.

## Current limitations and maintenance notes

- This is a demo/prototype, not a multi-instance production deployment: SQLite, in-memory cache/rate limits, and in-process retraining are used.
- Scores, explanations, cross-sell fit, and retraining metrics are deterministic/simulated. Model-version strings and UI descriptions such as “XGBoost,” “SMOTE-ENN,” and “SHAP” are metadata or explanatory UI, not evidence that those algorithms are executed.
- CSV is the only implemented ingestion path: uploads validate row schemas and numeric ranges, quarantine invalid rows with line-numbered reports, and send only valid rows to persistence/scoring. No CRM, billing, support, or product analytics connectors are present.
- OAuth requires provider credentials and verified provider email metadata. SMTP credentials are required for verification emails outside the unit-test environment.
- The internal `.agents/state` plans and reports are workflow artifacts; some describe intended/older implementations and should not override the behavior documented here from the current source.
