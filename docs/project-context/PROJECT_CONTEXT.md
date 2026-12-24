# Product context

Owner: Fauzan Pradana Linggih. Product: TAVORA, a restaurant operating system for Indonesia. Latest distribution checkpoint: **Beta 0.1 RC114** (wrapping RC96 source baseline, EA300 feature-freeze candidate). The current local web pilot is cash-first and synthetic only. Broader vision: quick-service, full-service, cafes, multi-outlet and multi-tenant operations, web back office and POS, React Native Android/iOS, offline-first operation, and customer web self-order.

## Portable AI context map
All technical docs live in `docs/project-context/` (English, concise, outside `rc114/`):
- `PROJECT_CONTEXT.md` (this file), `ARCHITECTURE.md`, `PRODUCT_SCOPE.md`, `BUSINESS_RULES.md`
- `CURRENT_STATUS.md`, `QA_MATRIX.md`, `RELEASE_GATES.md`, `DECISIONS.md`
- `NEXT_STEPS.md`, `SESSION_HANDOFF.md`
- Root instructions: `AGENTS.md` (plus `.agent/rules/tavora.md` pointing to it)

## Owner constraints and preferences
- **Operating setup:** Owner currently operates Antigravity from an Android smartphone using a cloud workspace without laptop/Windows/physical printer/POS hardware access. Keep handoffs concise, portable, and actionable. Communicate with owner in Indonesian; keep source code and technical documentation in English.
- **UI/UX:** Polished, distinct role-specific workspaces (cashier, waiter, kitchen, owner, customer), Indonesian hospitality feel, clean typography/spacing, accessible labels, readable touch targets (aim 44pt iOS / 48dp Android). Avoid generic template/AI slop and unnecessary cosmetic churn.
- **Engineering style:** Batched autonomous iterations, automated QA first, honest gap reporting. Never substitute LocalStorage static demos for financial persistence.

## Product & release lineage
`DEV 0.01–0.02` PRD/desk baseline (67 reqs, 186 cases) -> `DEV 0.03–0.06` schemas & monorepo scaffolds -> `DEV 0.07–0.10.6` auth/sync/catalog/POS/native-stage -> `DEV 0.20–0.85` shared table/waiter, KDS, inventory, finance, owner-lab, CRM/vouchers, hardware ESC/POS, payment simulator, SaaS control plane -> `DEV 0.90–0.92.4` unified runtime, offline lanes/leases/shifts/allocations, refunds, splits/merges, partial void, drafts/holds, drawer ops -> `EA01–EA296` web UX, branding, Image Studio, bank treasury, clean onboarding, health diagnostics -> `EA300` pilot freeze -> `EA306–EA312` packaging/distribution -> `FIX1` (v41) -> `RC1–RC30` closure audits -> `RC31–RC48` business-date policy & cutover review -> `RC49–RC54` reservations -> `RC55–RC60` production batches -> `RC61–RC72` delivery simulator & POS bridge -> `RC73–RC78` reservation/POS & production recipe bridge -> `RC79–RC90` production costing & scope freeze -> `RC96` consolidated QA runner -> `RC102` closeout audit -> `RC108` preflight/evidence tooling -> `RC114` unified QA handoff (baseline commit `d6cd23f`, tag `v0.1-beta-rc114`).
