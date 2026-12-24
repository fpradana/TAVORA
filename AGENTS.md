# TAVORA — Agent instructions

You are maintaining Fauzan's existing restaurant POS/OS. Start with docs/project-context/PROJECT_CONTEXT.md and CURRENT_STATUS.md. This is an existing product, not greenfield. The working source is rc114/app; the original distribution is rc114. Do not rewrite existing architecture, replace dependency versions, expand the frozen feature scope or overwrite data to make QA pass. Read existing docs and manifests before changing code.

## Highest priority
- Financial correctness, atomic/idempotent mutations, durable audit trails, exact IDR precision, no duplicate payments or silent loss; preserve recovery and reconciliation.
- Enforce authorization and tenant/outlet boundaries on the authoritative side. Never trust UI-only restrictions. Keep secrets, operator databases, raw profiles and real data out of Git.
- Use synthetic fixtures only. No public deployment, real payments, native distribution or commercial release without separately verified gates and owner authorization.
- Never fabricate test/acceptance results or weaken tests for a green outcome. Distinguish historical evidence, fresh tests, blocked checks and NOT_RUN.
- Preserve polished distinct role-specific UI (cashier, waiter, kitchen, owner, customer), accessibility, responsiveness and performance; avoid template-heavy AI styling.

## Workflow
Audit → targeted acceptance criteria → minimal safe change → targeted tests → regression → visual/security review as applicable → update docs/project-context/SESSION_HANDOFF.md. Keep commits small and reviewable. Batch sensible iterations when safe. Scope/architecture/financial rule changes, destructive migration, production deployment and spending require owner approval. No routine version bumps while release gate is blocked.

See ARCHITECTURE.md, QA_AND_RELEASE_GATES.md and NEXT_STEPS.md for concrete scripts and status. Do not assume Windows/physical device access: owner is using an Android phone with a cloud workspace.
