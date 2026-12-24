# TAVORA — Agent instructions

You are maintaining Fauzan Pradana Linggih's existing restaurant POS/OS. This is an existing product, not greenfield. Working source is `rc114/app`; the immutable distribution package is `rc114` (baseline commit `d6cd23f`, branch `rc114-import`, tag `v0.1-beta-rc114`). Do not rewrite existing architecture, replace dependency versions, expand frozen scope, or overwrite data to make QA pass.

## Start here (portable context in `docs/project-context/`)
Read these concise English documents before modifying code:
1. `PROJECT_CONTEXT.md` — product vision, owner constraints, history, UI preferences
2. `ARCHITECTURE.md` — authoritative SQLite runtime vs early PG/Next/Expo scaffolds
3. `CURRENT_STATUS.md` — verified fresh cloud QA results vs historical/NOT_RUN items
4. `PRODUCT_SCOPE.md` — 67 PRD requirements and frozen local pilot scope
5. `BUSINESS_RULES.md` — financial, idempotency, RBAC, offline, and domain invariants
6. `QA_MATRIX.md` — runnable verification commands and suite inventory
7. `RELEASE_GATES.md` — open release gates, Windows/hardware/UAT rules, export safety
8. `DECISIONS.md` — architectural and governance decisions (D01–D07)
9. `NEXT_STEPS.md` — prioritized roadmap and next five checkpoints
10. `SESSION_HANDOFF.md` — latest branch, commit, exact test runs, and next action

## Highest priorities
- Financial correctness: atomic/idempotent mutations, durable audit trails, exact integer IDR precision, no duplicate payments or silent loss; preserve recovery and reconciliation.
- Enforce authorization and tenant/outlet boundaries on the authoritative side. Never trust UI-only restrictions. Keep secrets, operator databases, raw profiles, and real data out of Git.
- Use synthetic fixtures only. No public deployment, real payments, native distribution, or commercial release without separately verified gates and owner authorization.
- Never fabricate test/acceptance results or weaken tests for a green outcome. Always distinguish `FRESH_CLOUD_PASS`, `FRESH_CLOUD_FAIL`/`BLOCKED`, `HISTORICAL`, and `NOT_RUN`.
- Preserve polished, distinct role-specific UI (cashier, waiter, kitchen, owner, customer), accessibility, responsiveness, and performance; avoid template-heavy AI styling.

## Immutable baseline & manifest rules
- Never force-push or overwrite `rc114-import` or `main`. Work on dedicated feature/fix/chore branches.
- Until an intentional checkpoint updates manifests, keep `rc114/` byte-identical:
  - Always invoke Python with `python3 -B` so `__pycache__/` is not created inside `rc114/`.
  - Run `rc114_handoff.py` with a fresh external destination outside `rc114/`.
  - Run `diagnose.mjs`, `npm install`, `prisma generate`, `next build`, `expo export`, and Docker/beta runtime smoke tests ONLY in an external copy (e.g., `/tmp/tavora-qa-runs/`), because `diagnose.mjs` overwrites manifest-tracked `docs/ENV_DIAGNOSTICS.json` and builds create/mutate lockfiles, `.env`, `generated/`, and build configs.

## Workflow
Audit -> targeted acceptance criteria -> minimal safe change -> targeted tests -> regression -> visual/security review as applicable -> update `docs/project-context/SESSION_HANDOFF.md` (and affected context docs). Keep commits small and reviewable; batch sensible iterations when safe. Scope, architecture, or financial rule changes, destructive migrations, production deployment, and spending require owner approval. No routine version bumps while release gates are blocked. Do not assume Windows or physical device access: owner operates from an Android phone with a cloud workspace.
