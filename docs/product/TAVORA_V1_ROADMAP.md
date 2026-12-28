# TAVORA V1 — Gated Production Roadmap

**Status:** Planning baseline draft; ADR-001 selects local-first single authority. Owner approval of remaining commercial scope and all acceptance evidence remain outstanding.  
**Branch baseline:** `work/cp36-cp40-ui-sync` @ `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`.

## Operating rule

Work is organized by outcome and release gate, not by an arbitrary CP number. One iteration may contain multiple tightly related tasks. Do not create another checkpoint unless it closes a named deliverable or records a genuine blocker.

Every iteration must state:
- exact requirement IDs in scope;
- current state and evidence before changes;
- expected user-visible outcome;
- tests to run (targeted first; full regression only when justified);
- physical/external acceptance required;
- files and manifests affected;
- commit SHA, CI links and remaining blockers.

## Baseline reality

- 67 requirements: 42 P0, 14 P1, 11 P2.
- 186 formal acceptance cases; 0/186 formally accepted in the current evidence report.
- 66 independent pilot UAT cases; 0/66 accepted.
- Current engineering report: 1,296 automated tests and browser evidence passed on the cited candidate, but this is not equivalent to formal PRD acceptance.
- Local authoritative runtime: Node 22 + SQLite, with extensive operational web/domain functionality.
- Production framework track: NestJS/Prisma/PostgreSQL has 11 foundation RLS tables and 26 mapped routes; operational POS/KDS/shift/inventory/finance domains are not yet at parity.
- Android QA APKs have been built and checksummed; physical installation, upgrade, lifecycle and full device acceptance remain incomplete.
- Physical LAN/printer/drawer acceptance, independent security/accounting/privacy review, Windows host acceptance and production deployment verification remain open.

## Phase 0 — Product and architecture freeze

**Iteration 1 — Current work**
1. Establish this charter and roadmap.
2. Reconcile the 67 requirement IDs and 186 formal cases with the canonical JSON, current CSV evidence and release gate register.
3. Produce a requirement master with separate fields for implementation, automated coverage, formal acceptance, physical/external acceptance and release criticality.
4. Record ADR-001: local-first single Local Hub authority with SQLite for V1. Resolve remaining payment/tax/inventory and commercial launch decisions with the owner.
5. Freeze the scope and identify the production source of truth.

**Exit gate:** ADR-001 recorded; approved V1 scope, remaining launch decisions resolved, no ambiguous in-scope requirements, traceability from every in-scope requirement to acceptance cases.

**Do not:** change runtime code, bump dependencies, migrate databases or run broad regression solely to create activity.

## Phase 1 — Product-critical workflow closure

**Iterations 2–3 (estimate; re-baseline after Iteration 1)**

Deliver end-to-end, integrated workflows:
- identity, outlet/device enrollment, roles and revocation;
- catalog/category/modifier/price/tax/service setup;
- table assignment, waiter order creation, hold/recall and cashier ownership;
- discount, split/merge, void/cancel and approvals;
- payment settlement, immutable receipt and controlled refund;
- shift opening, cash movements, close, handover and variance;
- owner/manager sales, shift, cash and audit reports.

**Exit gate:** each in-scope workflow passes its formal happy path, authorization negatives, concurrency/idempotency, boundary and recovery cases. No disconnected lab-only implementation may be counted as integrated product acceptance.

## Phase 2 — Restaurant service integration

**Iteration 4 (estimate)**

- Complete kitchen ticket lifecycle, station boundaries, re-fire/cancel and waiter-visible status.
- Complete the minimum launch inventory model: ingredient, recipe/modifier consumption, stock movement, waste and stock count—only to the level approved in the V1 charter.
- Integrate operational web screens with the same authoritative records as cashier/waiter/mobile.
- Complete receipt and kitchen print queue semantics, retry and uncertain-delivery recovery.

**Exit gate:** a representative restaurant service can run from opening shift through kitchen completion, payment, stock effect, receipt and close without manual database intervention.

## Phase 3 — Production architecture and resilience

**Iterations 5–6 (estimate; depends on topology decision)**

For the selected local-first architecture (ADR-001):
- Build a **separate production Local Hub runtime** with a deliberately designed authenticated staff/owner API. The existing `scripts/beta-local.mjs` is a closed synthetic localhost-only pilot; its optional LAN listener is customer-only. Do not expose it to staff LAN or the internet.
- Reuse the existing domain services selectively after proving production configuration, identity and data-isolation assumptions; do not reuse synthetic demo credentials or seed flows.
- Make the production Local Hub the single source of truth.
- Implement authenticated LAN pairing, device identity, transport security, fencing, multi-device concurrency and WAN/LAN partition recovery.
- Define encrypted backup, restore, device replacement, key rotation, upgrade and rollback.
- Ensure web management and Android clients use the same authoritative API/contracts.

PostgreSQL/cloud remains deferred for V1. If a future approved ADR reverses this decision, build the missing operational schema and APIs, port domain invariants/RLS and prove transactional parity before migration. Never operate SQLite and PostgreSQL as competing authorities for the same live records.

Both paths require a single documented authority model, durable commands, exact replay, conflict handling and tested disaster recovery.

**Exit gate:** production Local Hub is distinct from the synthetic beta; authenticated multi-device operations are demonstrated; no dual-write ambiguity; backup/restore and upgrade are verified on isolated environments.

## Phase 4 — Native device, hardware and security acceptance

**Iterations 7–8 (estimate)**

- Install and upgrade Android APK on the supported physical device matrix.
- Test cold start, permission flows, app background/foreground, force-stop, reboot, local persistence, offline sale and reconnect.
- Test separate LAN devices, WAN loss, LAN partition, hub restart and recovery.
- Test real receipt/kitchen printers and drawer interfaces supported by V1.
- Complete independent security/privacy review, key/secrets review, dependency audit and accounting/tax policy approval.
- Run performance/endurance against owner-approved workload and service-level targets.

**Exit gate:** all mandatory physical and external evidence accepted; no unresolved critical/high finding; financial and privacy policy owners sign off.

## Phase 5 — Formal acceptance and release candidate

**Iterations 9–10 (estimate)**

- Execute the exact 186 formal cases, recording case ID, result, tester, date, environment, app/source SHA and evidence.
- Execute the 66 independent UAT cases; record explicit approved exclusions only where the charter permits them.
- Fix failures by root cause; rerun failed and impacted suites, then run the required full release regression once.
- Verify clean install, upgrade, backup, restore, rollback, operator runbook and support diagnostics.
- Build and checksum release artifacts from the exact accepted commit.

**Exit gate:** all mandatory requirement and case acceptance complete; artifact source SHA matches tested source; release gates reviewed.

## Phase 6 — Controlled launch

**Iteration 11 (conditional)**

- Deploy to an isolated pilot outlet with synthetic/pre-production setup first.
- Verify health, backup schedule, monitoring, recovery contact, access control and incident response.
- Conduct supervised pilot service and reconcile all sales/cash/stock/shift records.
- Obtain explicit owner release authorization before any commercial production exposure.

**Exit gate:** pilot evidence accepted and production authorization explicitly granted.

## Iteration estimate and uncertainty

Planning estimate: **10–11 engineering iterations** after the current documentation pass, with possible reduction if integrated functionality is already present and independently accepted. This is not a promise that external testing can be compressed into those iterations.

The prior 8–12 estimate is retained as a planning range, not a deadline. Re-estimate after Iteration 1's canonical requirement audit and topology decision. Physical-device availability, printer/LAN hardware, independent reviewers, accounting decisions and provider contracts can extend calendar time without creating extra coding iterations.

## Scope control

- P0 remains mandatory unless the owner approves a formal change.
- KDS and minimum inventory are proposed as operational launch-critical despite baseline P1 labels; this requires explicit approval, not silent reprioritization.
- P2 commercial expansion remains deferred.
- No real PSP, bank, delivery or public SaaS integration is claimed unless a provider-backed acceptance path exists.
- Demo/static LocalStorage work is a separate derivative after production source is accepted; it must not alter production architecture or weaken production gates.

## Handoff policy for Codex / Antigravity

Do not hand off a broad "finish TAVORA" prompt. A handoff is justified only when the work requires repository-wide source inspection, coordinated code changes, environment-specific builds, physical device tooling or test execution unavailable in this session.

Each handoff must include:
1. one bounded phase and exact requirement IDs;
2. branch and immutable base SHA;
3. relevant source files and existing tests;
4. decisions already made and decisions that must not be changed;
5. expected patch and acceptance commands;
6. stop conditions and forbidden destructive actions;
7. evidence to return (changed paths, commit SHA, logs, CI, artifacts, residual gaps).

The agent must not expand scope, create speculative features, rewrite architecture, or repeat a full audit without a demonstrated need.
