# DEV 0.92.4 increment 3 — Shared drawer operating expenses (PARTIAL)

Synthetic loopback lab only. Source baseline: increment 2. No schema or native runtime metadata change. Back up before upgrade; do not downgrade after adding drawer expenses. No real merchant/cash data.

## Workflow
1. Run unified lab and ops demo with synthetic credentials. Enable shared shift control and strict handover, open a cashier shift and record a sale or treasury cash-in.
2. As owner/manager open `/owner/shifts/<shiftId>` (OPEN, strict handover), select category, amount IDR, reference to internal evidence (3–64 ASCII letters/digits/underscore/dot/slash/hyphen) and reason. Submit. The existing expenses list shows payout source. Request has no journal or reservation.
3. A different owner/manager (not shift cashier) reviews via `/owner/approvals/expense/<expenseId>`; verify evidence and physical payout before recording approval. Approval is a recording operation, not a money transfer or automatic proof of payout. Reject if invalid; insufficient cash requires resolution or rejection. A pending drawer expense blocks shift closure. Keep the same command ID when retrying a lost response.
4. Review cashier shift expected cash, financial report and expense record; close shift and handover net available cash. Original cash sales, revenue, inventory, tax and receipt remain unchanged.

## API
`POST /api/v1/finance/<tenantId>/expense` existing treasury body remains supported. Drawer extension requires exactly `commandId, amount, category, reason, payoutSource: "DRAWER", shiftId, evidenceRef`. Roles OWN/MGR/FIN, no device identity. Categories RENT, UTILITIES, SUPPLIES, OTHER. Positive integer rupiah <=1e12. Strict handover and OPEN shift required. `approve-expense` / `reject-expense` use existing `commandId, expenseId, reason` and OWN/MGR non-device authorization. Original command binds source, amount, category, maker, reference and shift. Independent approval; current per-shift and aggregate drawer balance rechecked under transaction. Approval debits OPERATING_EXPENSE and credits DRAWER, updates shift version and expense status and audit/command atomically. Duplicate command replay is scoped to original actor and identical input. Paid drawer expenses reconcile to journal; reported separately from treasury expenses. Existing treasury approval path unchanged. No source schema change, no new native build.

## Cash and accounting
Expected physical cash = opening float + shared cash sales + cash-in − cash-out − approved drawer refunds − approved drawer expenses. Opening float stays outside GL and cannot fund expenses. Handover uses net drawer amount. Pending entries do not reserve funds; a competing payment/transfer/expense may consume the available balance and approval can fail. Do not manually pay on the assumption that a pending request guarantees approval. Separate payout state, evidence attachment, proof validation, reimbursement and inventory receipt/invoice expense classification are not implemented. Evidence reference is not an upload; no uniqueness enforcement for reference codes.

## Verification
Run `RUN_DRAWER_EXPENSE_QA.cmd` (four new HTTP/SQLite scenarios), `RUN_QA.cmd` (all tests including new), `npm run typecheck:core`. See logs and `QA_DRAWER_EXPENSE_0924_INC3.json`. The web tests exercise HTTP routes, not interaction with the new forms. Native Android/iOS, live hardware, physical payouts and 186 formal product acceptance cases not run. Production NO-GO.
