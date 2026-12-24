# DEV 0.90.26 — Mixed Tender & Allocation (PARTIAL)

Synthetic Payment Lab only (`RUN_PAYMENT_LAB.cmd`). No real provider, QRIS, card processing, or actual cash movement. Unified lab and native apps remain cash-only. No schema migration is introduced: the immutable settlement JSON carries the additional tender breakdown. Use a fresh synthetic database or a verified backup; do not downgrade after recording mixed tender, because older runtimes cannot reconcile its allocation.

## API
Use existing synthetic cashier device login, shared order authority and served order. Prefix `/api/v1/payment/{tenantId}/`.
1. POST `create` with `commandId`, `epoch`, `orderId`, `version`, `expectedTotal` and optional `digitalAmount` (integer IDR, strictly between zero and the server-recomputed total). Omitting `digitalAmount` preserves digital-only behavior. No voucher/member combination.
2. The existing signed simulator webhook confirms precisely the digital amount. A pending or mismatched capture does not permit settlement. Cancellation retains existing fallback behavior.
3. POST `reconcile` with a fresh `commandId`, `epoch`, `intentId` and `cashReceived` for a mixed intent. Use the same cashier actor/device as intent creation. Cash must cover the remainder; change is calculated only against cash. Omitting cash is digital-only and requires the capture to cover the entire order. Never repeat a physical cash handoff on ambiguous response; inspect intent state and retry the exact same command/body.

Example total 80,850; digital capture 30,000; cash due 50,850; cash received 60,000; change 9,150. Settlement amount 80,850, combined received 90,000, paymentMethod `MIXED_SIMULATED`, tenders `{cash:50850,digital:30000,cashReceived:60000,change:9150}`. A single transaction posts debit DRAWER 50,850 and SIM_CLEARING 30,000, credit SALES/TAX_PAYABLE/SERVICE_PAYABLE per historical quote, then marks order paid and intent settled. Failure rolls back the settlement, not the already verified capture. Exact idempotent replay, immutable original snapshot. Finance settlement list identifies mixed and returns the tender breakdown. Remittance transfers only cash net from DRAWER to CASH; report reconciles cash and digital independently. Shift cash calculation recognizes cash net rather than gross for mixed snapshots; actual mixed shift/handover workflows are not verified. ESC/POS formatter labels digital as simulated and rejects inconsistent allocation. No native mixed receipt/checkout or printer operation.

## Test
`RUN_MIXED_TENDER_QA.cmd` runs actual HTTP/SQLite payment tests (including seven mixed scenarios) plus finance, refund, shift, handover, hardware, owner-web and Android metadata regressions. `RUN_QA.cmd` runs full Node suite. Current evidence is `QA_RESULTS_09026.json`; earlier evidence is historical. Device and formal acceptance remain NOT_RUN.

## Limits
Only one simulated digital tender and one cash tender. No multiple providers, partial payment ledger, voucher/loyalty, refunds to mixed tender, capture cancellation after confirmation, chargeback, provider settlement, or digital payout. A captured intent whose cash remainder cannot be collected needs manual review; no automatic compensation. Existing simulator trust is not production security. No actual physical receipt, native UI, or real provider; all production gates remain NO-GO.
