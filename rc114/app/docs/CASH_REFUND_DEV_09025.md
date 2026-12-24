# DEV 0.90.25 — Cash Treasury Refund (PARTIAL)

Synthetic unified SQLite lab only. No actual payment gateway or physical cash movement. The new finance API records an independently reviewed manual payout; this is not a cash dispenser. Run against a fresh synthetic lab or verified copy of a v10 database, with a backup. The v10 marker is retained; table/index/triggers are added in an atomic schema transaction on startup. Do not downgrade a database containing refunds to an earlier runtime; older reports cannot reconcile the new journal. Full upgrade/downgrade compatibility, native UI, cashier refund display, physical acceptance and production Postgres remain open.

## Scope and accounting
- Only fully settled CASH shared orders with either exact legacy remittance or finalized shift handover. Pending or partial handover is not enough. Original order and settlement are immutable. No refund of dedicated offline sales, voucher, loyalty, digital or mixed payments. No refund from active drawer.
- Owner, manager or finance staff without device session may request; only an independent owner/manager can review. One pending request per sale. Rejected requests retained; no posting. Approved requests immutable. The approval records a manually verified treasury payout; reason required. Not an automated physical handoff or separate payout confirmation.
- Use cumulative IDR allocation: floor(net * cumulative / total), then floor(tax * remaining / (tax+service)); service receives residual. Difference from previous cumulative allocation posts to debit SALES/TAX_PAYABLE/SERVICE_PAYABLE and credit CASH. Each component is monotonic and full cumulative refund reverses the original components exactly. Not line-item refund or jurisdiction-specific fiscal credit note. No inventory or COGS reversal: served food is not assumed returned to stock.
- Journal in current open UTC calendar month, immutable original period; available treasury balance required. Audit, finance command result, refund decision and journal commit together. Command replay uses exact actor/body/ID. Report verifies sum of approved refunds against refund cash journal, preserves drawer/shift reconciliation and returns cashFlow.refundPayments when nonzero. Existing settlement listing remains gross and receipt does not show refund status; use refund list and report together.

## API (loopback only, bearer from synthetic login)
Prefix `/api/v1/finance/{tenantId}/`; `GET refunds` lists newest 200 scoped rows, with `truncated`. Do not share tokens. POST JSON:

`request-refund`: `{ "commandId":"<unique uuid>", "orderId":"<paid order UUID>", "amount":10000, "expectedRefunded":0, "reason":"Customer complaint" }`

`approve-refund` or `reject-refund`: `{ "commandId":"<new unique uuid>", "refundId":"<request command UUID>", "reason":"Independent manual payout verification" }`

`expectedRefunded` is total previously approved, not amount pending. Reuse exact commandId/body if response is lost; do not retry with a different ID. If an approval is ambiguous, reconcile API state and physical cash before acting again. Rejection may be used when no payout occurred. Do not use actual merchant funds or customer data.

## Run
1. `RUN_CASH_REFUND_QA.cmd` for finance, shift, handover, refund and Android metadata regression.
2. `RUN_UNIFIED_LAB.cmd` and `RUN_OPS_DEMO_SETUP.cmd`; create synthetic FIN and MGR roles via merchant admin. Native and owner browser refund screens are not implemented; use API for this lab.
3. `RUN_QA.cmd` for full suite. See current QA JSON/logs; previous reports are historical.

## Next
Mixed payment needs explicit tender allocation, change only on cash tender, separate provider clearing and receipt snapshots, refund-to-original-tender rules and atomic ledger settlement. Do not represent simulated payment as real QRIS. Also need refund UX, drawer refunds, loyalty and voucher reversals, receipt credit notes, formal device/acceptance, fiscal policy and production migration.
