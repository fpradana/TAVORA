# Product scope

Authoritative baseline: `rc114/app/docs/prd-baseline/requirements.json` (**67 requirements**: 42 `P0`, 14 `P1`, 11 `P2`) and `qa_cases.json` (**186 formal cases** across 12 kinds: 67 functional, 67 authorization, 10 concurrency, 8 boundary, 8 resilience, 7 financial, 6 negative, 5 security, 4 hardware, 2 external, 1 regression, 1 privacy).

## Requirement domain breakdown
`CAT` (7), `POS` (7), `ORG` (6), `PAY` (6), `INV` (6), `TAB` (4), `SHIFT` (4), `RPT` (4), `PROC` (4), `AUTH` (3), `KDS` (3), `PRT` (2), `SYN` (2), `CRM` (2), `WEB` (2), `SAAS` (2), `HUB` (1), `AUD` (1), `PROD` (1).

## Reconciled implementation status (local synthetic runtime vs PRD)
All 67 requirements are at most **PARTIAL** in local synthetic runtime; **0/67 are formally certified** (`0/186` formal cases accepted). The 4 requirements marked `MISSING` in historical `REQUIREMENT_AUDIT_091.csv` have since gained local synthetic foundations in `apps/unified-lab/`:
- `TAB-004` (Reservations, P1): Implemented locally in `RC49–RC54` + POS hold/seating bridge in `RC73–RC78` (`reservations.mjs`). Still open: automated walk-in/floor availability guarantees, privacy retention/purge policy, browser retry persistence across page close.
- `PROD-001` (Production batches, P2): Implemented locally in `RC55–RC60` + recipe carrying value `RC78` + paid-expense overhead allocation & abnormal waste `RC79–RC90` (`production.mjs`). Still open: reversal execution, multi-expense/automatic overhead rates, accounting policy sign-off.
- `WEB-001` (QR menu & self-order, P2): Implemented locally in `EA35/EA37/EA88/EA100` (`customer-web.mjs`, `customer-lan.mjs`, `table-qr.mjs`). Still open: cryptographic short-lived table-token authorization, TLS/HTTPS public deployment, physical QR scanning & real-phone UAT.
- `WEB-002` (External delivery orders, P2): Implemented as synthetic simulator in `RC61–RC66` + cashier POS admission/reconciliation in `RC67–RC72` (`delivery.mjs`). Still open: real GoFood/GrabFood/ShopeeFood integrations, provider webhooks/cancel callbacks, commission/payout accounting.

## Proposed frozen local web pilot scope (`EA300` / `RC90`)
- **In scope (proposed, awaiting owner formal approval):** Single trusted host, loopback localhost, synthetic data only, cash-first POS, waiter/kitchen/service, shifts/handovers/drawer ops, catalog/inventory/recipes/procurement, treasury/bank reconciliation (manual), reservations, production batches, delivery simulator, health diagnostics, and browser receipt printing (`P15`).
- **Pilot UAT matrix (`pilot_acceptance_66.csv`):** 66 scenarios total — **60 required** for localhost-only web pilot; **6 excluded** from localhost scope (`P11`, `P12`, `P13`, `P16`, `P43`, `P51` — LAN/native/external). Exclusions are proposed, not waived by the owner. `P41` requires human decision.

## Explicitly out of scope / not certified
- Production multi-tenant PostgreSQL/RLS parity beyond the 11 foundation tables.
- Integrated real QRIS/card/e-wallet PSP payments, real bank feeds, payroll, statutory tax/e-filing, full general-ledger statutory accounting.
- Commercial SaaS self-service billing, named operator MFA/RBAC, encrypted SQLite/at-rest key attestation.
- Physical USB/Bluetooth/LAN thermal printer delivery confirmation, cash drawers, barcode scanners, customer displays.
- Native Android APK / iOS IPA runtime acceptance and public internet deployment.
- Historical populated-outlet business-date migration execution (`rc48-cutover-review.mjs` is read-only analysis only).
- District-specific Indonesian tax, privacy (UU PDP), and PJP regulatory compliance require future professional verification.
