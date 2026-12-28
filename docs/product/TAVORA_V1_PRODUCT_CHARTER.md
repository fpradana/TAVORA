# TAVORA V1 — Product Charter (Draft for Owner Approval)

**Status:** DRAFT — architecture direction accepted in ADR-001; not a release authorization  
**Planning baseline:** `work/cp36-cp40-ui-sync` at `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`  
**Canonical requirement baseline:** `rc114/app/docs/prd-baseline/requirements.json` (67 requirements) and `qa_cases.json` (186 formal cases).  
**Evidence baseline:** `docs/project-context/CP41_CP50_EXECUTION.md`, `CP49_REQUIREMENT_EVIDENCE.csv`, `PRODUCT_SCOPE.md`, `ARCHITECTURE.md`, and `RELEASE_GATES.md`.

## 1. Product objective

Deliver a dependable restaurant point-of-sale product that a real Indonesian restaurant can operate for daily service, with consistent operational and financial records across supported web and Android workflows. The product must remain usable through expected connectivity interruptions, recover safely, and provide verifiable auditability.

V1 is successful only when a restaurant can complete the complete service lifecycle—not merely open screens or pass isolated unit tests:

1. Configure a business, outlet, devices, staff, roles, menu, prices and service/tax rules.
2. Open a shift and establish the opening cash float.
3. Seat guests and create, edit, hold and route orders.
4. Send and track kitchen work; complete service.
5. Settle orders, issue receipts, process controlled voids/refunds and record cash movements.
6. Close and reconcile shifts with independent handover where required.
7. Review trustworthy sales, cash, shift and audit reports.
8. Recover from app restart, device interruption, network loss and printer failure without duplicate, missing or silently altered financial records.

## 2. Target customer and launch boundary

**Primary customer:** an Indonesian single-outlet restaurant/café or small food-service operator that needs an integrated cashier, waiter, kitchen, owner/manager and cash-control workflow.

**Initial commercial boundary (proposed):**
- One restaurant business and one outlet per initial deployment.
- Multiple authorized devices/roles within that outlet.
- Web management and operational interfaces plus Android terminals.
- Cash-first settlement; external payment methods may be recorded only to the extent that the approved V1 payment workflow can reconcile them safely.
- Indonesian Rupiah as integer minor-unit accounting values (whole IDR); no floating-point money.
- Indonesian locale and supported business-date timezones WIB/WITA/WIT.
- Synthetic test data in QA; no production customer data in engineering evidence.

This is a proposed launch boundary, not yet an approved architecture or a waiver of existing requirements.

## 3. Product surfaces

| Surface | V1 responsibility | Acceptance boundary |
|---|---|---|
| Web operations | Cashier, waiter/service, kitchen/KDS, shift and recovery workflows | Browser workflow is complete, responsive and backed by the authoritative service |
| Web management | Owner/manager dashboard, catalog, staff/roles, stock, finance, reports, audit | Authorized changes persist and reconcile with operational records |
| Android | Operational terminal workflows and supported offline lane | Real install, restart, lifecycle, offline and upgrade behavior verified on physical devices |
| Local hub / service | Device coordination, shared authority, LAN and synchronization | Pairing, fencing, recovery, isolation and WAN/LAN partition behavior verified |
| Hardware | Receipt and kitchen printing; drawer integration where supported | Real hardware delivery/recovery verified; simulator tests are not physical acceptance |

iOS is not assumed to be a V1 release blocker until the owner explicitly confirms it as a launch requirement. The existing Expo source may continue to target iOS, but Android and web are the first required acceptance surfaces under this proposal.

## 4. Core product principles

1. **One source of truth per deployment:** no screen or device may invent an independent financial truth.
2. **Offline-safe, fail-closed:** offline capability is explicit, bounded, recoverable and auditable.
3. **Financial integrity before convenience:** exact integer amounts, atomic/idempotent commands, append-only journals, explicit reversals and maker-checker approvals.
4. **Authorization at the authority boundary:** tenant/outlet/role/device checks are enforced server-side, not only hidden in UI.
5. **No silent data loss:** retries, conflicts, stale approvals and uncertain hardware delivery remain visible and resolvable.
6. **Operational clarity:** staff can understand order, kitchen, payment, shift and recovery states without developer assistance.
7. **Evidence-backed release:** automated tests, browser tests, physical QA, UAT and independent reviews are distinct evidence types.

## 5. Launch scope proposal

The baseline PRD priority remains authoritative until formally amended. The following is a *release-criticality overlay*, not an automatic reprioritization of the 67 requirements.

### Required for V1 candidate
- All 42 baseline P0 requirements: AUTH, ORG, CAT, POS, TAB, PAY, SHIFT, PRT, SYN, HUB, RPT and AUD.
- KDS workflows (KDS-001..003): promoted as operationally essential for an integrated restaurant service.
- Minimum inventory controls (INV-001..006): promoted as operationally essential where menu availability, recipe consumption, waste and stock integrity are represented in the product.
- Existing security, financial, audit, backup/restore and recovery invariants.

### Explicitly deferred from initial launch unless a signed business decision promotes them
- P1 reservations (TAB-004), electronic payment provider integration/reconciliation (PAY-005..006), advanced menu/margin exports (RPT-003..004) where they require external policy/provider commitments.
- P2 procurement lifecycle (PROC-001..004), production batch enhancements (PROD-001), CRM/loyalty (CRM-001..002), public QR self-order (WEB-001), real delivery provider integrations (WEB-002), SaaS billing/platform admin (SAAS-001..002).

Deferral must not break any in-scope workflow or misrepresent a simulator as a live integration. Existing P1/P2 classifications and requirement rows must be preserved in the source baseline until owner approval updates them.

## 6. Explicit non-goals for initial launch

- Full statutory accounting/general ledger, tax filing or legal/tax certification.
- Real QRIS/PSP, bank-feed or delivery-platform integration without approved provider contracts and verified callbacks/reconciliation.
- Public self-service SaaS tenant signup, subscription billing and platform operations.
- Payroll, advanced CRM/loyalty and broad enterprise multi-outlet analytics.
- Claims of UU PDP, PJP or other regulatory compliance without qualified review.
- Public internet exposure of a localhost/LAN-only service without a separately approved secure deployment design.

## 7. Quality attributes

| Attribute | V1 expectation |
|---|---|
| Financial correctness | No duplicate settlement, negative due, silent overwrite, unbalanced journal or untraceable correction |
| Availability/recovery | Documented startup, backup, restore, device restart and interrupted-command recovery |
| Security | Least privilege, tenant/outlet/device isolation, secure secrets, revocation and auditable privileged actions |
| Offline | Explicit grant/lease, bounded limits, immutable pending evidence, deterministic replay/conflict resolution |
| Performance | Owner-approved workload and latency targets; measured on representative hardware before release |
| Accessibility/usability | Responsive layouts, usable touch targets, keyboard/screen-reader semantics where applicable |
| Maintainability | Supported runtime versions, reproducible builds, migrations and rollback procedure |
| Observability | Sanitized diagnostics, actionable health states, no credential/database leakage |

## 8. Release definition

A V1 candidate is not production-ready until every applicable release gate is accepted with traceable evidence. A passing automated regression suite alone does not certify a requirement. A requirement can be marked ACCEPTED only when its exact acceptance criteria, environment, build/source SHA, tester, date and evidence are recorded.

Commercial launch remains HOLD and production remains NO_GO until the owner authorizes release after all mandatory gates pass.

## 9. Owner decisions required before architecture freeze

| Decision | Recommended default | Why it blocks final architecture |
|---|---|---|
| Deployment topology | **DECIDED: local-first single Local Hub authority using SQLite for initial V1**; see ADR-001. Production security/physical acceptance remains open. | Reuses operational domain while preserving a single transactional authority.
| Multi-device connectivity | Local LAN for same-outlet terminals, with explicit internet outage behavior | Determines hub pairing, TLS/trust, device identity and sync contracts |
| Web hosting | Management/remote access only after a hardened public deployment design; LAN/local web first | Current web runtime is not equivalent to the Next.js scaffold |
| Android support | Android required for V1; iOS separately gated | Determines physical device matrix and release scope |
| Payments | Cash-first; other tender types recorded/reconciled only under an approved policy | Real PSP integration requires contracts, signatures, callback and reconciliation design |
| Tax/service policy | Configurable per outlet, owner/accountant-approved before live use | PBJT/PB1/service treatment cannot be guessed |
| Inventory | Decide whether recipe-based depletion is mandatory at launch | Impacts stock ledger, modifiers, waste and costing acceptance |
| Commercial model | Single-outlet paid pilot before SaaS self-service | Prevents premature billing/tenant platform expansion |

**No implementation agent may silently decide these questions.** If a decision is required, record the options, impact and recommendation, then request owner approval.

## 10. Source-of-truth precedence

1. This approved V1 charter and approved amendments.
2. Canonical PRD JSON and formal QA case JSON under `rc114/app/docs/prd-baseline/`.
3. Approved architecture and business-rule decisions.
4. Current requirement evidence matrix and release-gate register.
5. Checkpoint reports and historical notes.

If sources conflict, do not pick whichever is most convenient. Record the conflict and resolve it explicitly.
