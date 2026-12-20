# ChurnShield implementation rules

## Operating rules (implementation plan §0)

1. **No invented numbers.** Every metric that appears in the UI, README or resume must be produced by a script that writes JSON/Markdown under `docs/benchmarks/` with the git SHA, random seed, dataset manifest hash and command used. No hard-coded "baseline metrics" in application code.
2. **No paid services, no cloud credentials, no telemetry.** Nothing in this plan may require a credit card. If a step seems to need one, stop and record the blocker in `docs/decisions/`.
3. **Open source only for core dependencies** (permissive licenses preferred: MIT/BSD/Apache-2.0/PostgreSQL). Avoid AGPL/SSPL/"source-available" components in the core path.
4. **Small PRs, one phase at a time.** Each phase ends with its acceptance checks passing in CI before the next begins.
5. **Honest scope.** At the end of every phase, update the README section *"What is real vs. simulated"*. If something is still simulated, it says so.
6. **Negative results are results.** If SMOTE-ENN or focal loss does not beat the baseline, publish that. The ablation table is the deliverable, not a particular winner.
7. **Secrets never enter git.** `.env.example` only. Add `gitleaks` to CI.
8. Pin runtimes: Node 22, Python 3.12, PostgreSQL 16. Lock all dependencies (`package-lock.json`; `uv.lock` or hashed `requirements.lock`).

## Hand-off rules

- Update the progress file after every task, and sooner if a task is long.
- If you sense you're running low, stop at a clean point, commit with a "WIP:" prefix, and write a RESUME HERE note: exact next command, uncommitted changes, failing tests, gotchas.
- At the start of every session (including a different model): read plan §0 and the progress file fully, run git status, git log -10 and the test suite, reconcile any mismatch (the repo wins; log it), then continue from "Next action". Do not redo DONE tasks.
- Keep the progress file compact: a status table, not narrative. Collapse old session logs into one line each.
