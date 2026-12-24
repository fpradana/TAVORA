# DEV 0.50 finance profile — synthetic only

Run Node 22.13+ `RUN_FINANCE_LAB.cmd` and in a separate terminal `RUN_FINANCE_DEMO.cmd`. The HTTP service listens on loopback 127.0.0.1:4306. Credentials are generated in demo-data/finance-lab/LOCAL_CREDENTIALS.json. Never share these credentials or use real restaurant data. Fresh profile; no upgrade/migration from existing lab. Restart preserves data. The demo uses fixed command IDs and assumes untouched synthetic data. Never delete a database to recover a lost response.

## Model and postings

All amounts integer IDR; BigInt aggregate and valuation math, bounded conversions. Journals are immutable rows containing balanced JSON debit/credit lines. No arbitrary journal POST endpoint. The service validates each row before insert. Inventory hook runs inside the same authorized transaction as stock movement, audit and command record. Strict finance outlets cannot transfer with nonfinance outlets. Source movement uses independently calculated carrying value. Unknown-cost stock gain is blocked in this profile, not silently zero-valued. A receipt accrues goods received not invoiced (GRNI); supplier return before invoice reverses GRNI at original purchase cost with variance against inventory carrying value. Invoices must match one entire receipt net of all prior returns, no taxes/freight or price variances; duplicate receipt and supplier/invoice number within outlet blocked. Returns after invoice are blocked until credit-note functionality exists. No external money movement.

| Operation | Debit | Credit |
|---|---|---|
| Capital funding | Cash | Capital |
| Expense approval | Operating expense | Cash |
| Goods receipt | Inventory | GRNI |
| Matched invoice | GRNI | AP |
| Supplier settlement | AP | Cash |
| Cooking consumption | Cooking cost | Inventory |
| Stock loss | Stock loss | Inventory |
| Transfer dispatch | Transfer clearing | Inventory |
| Transfer receive | Inventory | Transfer clearing |
| Pre-invoice return | GRNI (purchase cost), debit variance if needed | Inventory (carrying value), credit variance if needed |

The fixed COA is not customizable. Outlet transfer clearing can have credit net at the destination; classification is provisional, not an outlet standalone financial statement. Net clearing offsets across both outlets after receipt. Treasury cash is entirely separate from POS drawer. Expense approval implies a recorded synthetic cash expense, not an actual payment. Owner can fund treasury; FIN can submit expenses and record invoices and supplier payments; OWN/MGR can approve/reject another maker's expense. All reads require OWN/MGR/FIN with no device. Outlet scope determined by authenticated session. Invoice settlement checks expected paid amount, remaining debt, and available cash, with replay-safe command IDs. No separate payment approval yet.

## HTTP

Prefix `/api/v1/finance/:tenantId/`; Bearer session token. Reads: GET `report`, `journal`, `expenses`, `invoices`. All mutation POST bodies include `commandId` (1–64 ASCII alphanumeric/underscore/hyphen) plus exact fields below. Same actor + payload replays stored result; different actor or payload rejected. No generic posting endpoint. Use local synthetic credentials for login at `/api/v1/identity/:tenantId/login`.

| Operation | Other JSON fields |
|---|---|
| fund | amount, reason |
| expense | amount, category (RENT, UTILITIES, SUPPLIES, OTHER), reason |
| approve-expense / reject-expense | expenseId, reason |
| invoice | receiptId (inventory receiving command ID), invoiceNo, amount |
| pay-invoice | invoiceId, amount, expectedPaid |
| close | period (YYYY-MM UTC, past month only), reason |

Period closing is a monotonic past-month marker; posting time is server time and posting to closed months is blocked. No historical posting, period reopening, formal financial close or period-specific reporting. Report is cumulative cash movements, treasury cash, inventory, GRNI, AP, recorded costs and signed debit-net account balances with trial balance difference. Report scope explicitly INCOMPLETE_LAB_NOT_PNL. No sales or tax postings; no profit figure. Inventory cooking cost is an operating consumption measure, not formal COGS. List endpoints limit 200 and return truncation flag.

## QA evidence

`node --test tests/finance.test.mjs` (26 tests); `RUN_QA.cmd` (586 total); `docs/FINANCE_QA.log`, `docs/QA.log`, `docs/FINANCE_DEMO.log` and `docs/FINANCE_STATIC.log`. Demo actual repeated twice on same DB, identical output. npm registry DNS EAI_AGAIN. Native, Windows, NestJS and PostgreSQL not verified. No exact 186 product acceptance cases executed. All previous release blockers remain.

## Next

Sales settlement and revenue recognition (including tax/service liabilities), signed sync, invoice credit notes, treasury versus drawer reconciliation, payment approval, journal reversal, period filters, consolidation, backoffice UI and production migrations. No production deployment until verified native/PG/security and actual accounting review.
