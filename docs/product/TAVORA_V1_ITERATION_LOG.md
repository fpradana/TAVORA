# TAVORA V1 — Iteration Control Log

This file is the operational control point for the V1 roadmap. Update it at the end of every iteration.

## Current state

| Field | Value |
|---|---|
| Roadmap phase | Phase 0 — Product and architecture freeze |
| Current iteration | Iteration 1 — PRD and roadmap consolidation |
| Status | IN PROGRESS |
| Baseline branch | `work/cp36-cp40-ui-sync` |
| Baseline SHA | `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa` |
| Commercial gate | HOLD |
| Production gate | NO_GO |
| Release authorized | false |

## Iteration 1 checklist

- [x] Verify repository and working branch head.
- [x] Read current architecture, business rules, product scope, release gates and CP41–CP50 evidence.
- [x] Establish V1 product charter draft.
- [x] Establish gated V1 roadmap draft.
- [x] Reconcile canonical 67 requirement JSON against CP49 evidence row-by-row; all 67 IDs map to a CP49 row.
- [x] Reconcile all 186 formal acceptance cases to canonical requirement IDs; all cases are baseline NOT_RUN and mapped to at least one requirement.
- [x] Create normalized requirement master with separate implementation, related automated-test references, formal acceptance, independent UAT and physical/external evidence states.
- [x] Decide V1 deployment topology: local-first, single Local Hub authority with SQLite (ADR-001). Remaining owner decisions: Android/iOS launch scope, payment/tax policy, minimum inventory and commercial pilot scope.
- [ ] Approve and freeze V1 scope.

## Architecture decision

- [x] ADR-001 accepted as the V1 architecture direction: one Local Hub authority, SQLite accessed only by that process, web/online Android through authenticated API, bounded signed Android offline journal, PostgreSQL/cloud deferred.
- [ ] Build a separate production Local Hub runtime. Current `scripts/beta-local.mjs` is closed synthetic and staff-loopback-only; its optional LAN listener is customer-only. Do not expose it as the production staff API.
- [ ] Validate production identity, LAN pairing/transport, device revocation, physical resilience, backup/restore and upgrade/rollback before pilot acceptance.

## Known facts — do not overstate

- Canonical baseline is 67 requirements (42 P0, 14 P1, 11 P2) and 186 formal QA cases.
- Current CP49 evidence matrix records implementation as PARTIAL and formal acceptance as NOT_RUN; this does not prove every feature is absent.
- CP41–CP50 report records 1,296 automated tests and browser evidence on cited candidate commits; this is not formal PRD acceptance.
- Current architecture notes identify the local Node/SQLite runtime as the fuller operational beta and NestJS/PostgreSQL as an early scaffold with 11 RLS tables.
- Source inspection confirms `scripts/beta-local.mjs` is explicitly a closed synthetic pilot bound to `127.0.0.1`; optional LAN is a separate customer-only listener. It is not a production Local Hub and must not be exposed to staff LAN.
- Android QA artifacts exist, but physical device install/upgrade acceptance remains incomplete.
- LAN/printer/drawer, independent security/privacy/accounting review, Windows host acceptance and production deployment verification remain open.

## Decision register

| ID | Decision | Status | Owner / next action |
|---|---|---|---|
| V1-D01 | V1 production authority: local-first SQLite hub vs PostgreSQL/cloud | DECIDED — ADR-001 | Single Local Hub authority; production security/physical acceptance still open |
| V1-D02 | V1 Android required; iOS launch requirement | PROPOSED | Owner confirmation |
| V1-D03 | Cash-first settlement; whether any real PSP is mandatory | PROPOSED | Owner/accounting/provider decision |
| V1-D04 | Outlet-specific PBJT/PB1/service-charge policy | OPEN | Owner/accountant approval |
| V1-D05 | Minimum inventory/recipe depletion required for launch | PROPOSED | Owner confirmation |
| V1-D06 | Single-outlet initial commercial pilot vs multi-outlet | PROPOSED | Owner confirmation |

## Iteration closeout template

- Iteration:
- Goal:
- Requirement IDs:
- Changes:
- Targeted verification:
- Full regression rationale/result:
- Physical/external tests:
- Commit SHA / CI:
- Requirements accepted:
- Remaining blockers:
- Next iteration:
