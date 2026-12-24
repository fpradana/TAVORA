# DEV 0.50.1 — financial completion lab (PARTIAL)
Synthetic only. Start `RUN_FINANCE_COMPLETION_LAB.cmd` (127.0.0.1:4307), then `RUN_FINANCE_COMPLETION_DEMO.cmd` separately. Node 22.13+ required; no external packages for desktop. Fresh profile in demo-data/finance-completion-lab; never copy real data or delete a prior database to retry. Credentials generated locally; never share. Old finance profile remains usable, but no schema/data migration or downgrade support. New profiles require fresh schema supporting PAID.

## Operational design
Authenticated POS terminal accepts waiter request, kitchen uses frozen recipe and posts cooking cost at PREPARING, waiter confirms all tickets SERVED. Only fully served OPEN shared orders can be settled (full cash only). Settlement command recalculates historical catalog quote, totals and configured illustrative tax/service; checks epoch, order version, scope and tender. Payment, PAID status, table release, audit and command result commit atomically. Same actor/device and same command returns saved response even after payment; altered payload denied. No external money movement. No partial payments, mixed tender, refund, discount, unpaid credit, prepay, tips or paid-order reversal here. Legacy local POS checkout and its signed sync remain separate.

Shared sale posts Dr DRAWER (net tender after change), Cr SALES (net menu), Cr TAX_PAYABLE and Cr SERVICE_PAYABLE. Service charge classified provisionally as liability pending policy/accounting review, not revenue. Neither amount is a statutory rate determination. Drawer is an aggregate shared-sale clearing account, not actual till/shift float. Remittance by distinct authenticated OWN/MGR without a device, for a single settlement, requires counted amount exactly equal to recorded cash. Dr CASH Cr DRAWER, immutable remittance + audit; no shortage/overage resolution or independent physical verification beyond operator confirmation. Finance report reconciles drawer to settlement minus remittance ledger. No actual bank deposit.

Supplier payment: in completion profile direct pay-invoice blocked. OWN/MGR/FIN without device requests payment against current expected paid amount; distinct OWN/MGR approves/rejects. Approve atomically checks invoice revision via paid amount, outstanding, and treasury cash, posts AP_PAYMENT and updates invoice and request. Failed approval rolls back. No reservations on pending requests; competing requests may become stale. No credit note after invoicing, general reversal, disbursement transport, or due-date aging.

## API
Prefix `/api/v1`; Bearer session token. All POST bodies use `commandId` plus listed fields. Shared command also requires epoch; same user/device replay. Finance command same actor + payload replay. All routes scope to authenticated tenant/outlet; no client-specified price.
- `POST /shared/:tenantId/settle`: orderId, version, epoch, received.
- `GET /finance/:tenantId/settlements`: settlement history with remittance flag, max 200.
- `POST /finance/:tenantId/remit`: orderId, counted, reason.
- `POST /finance/:tenantId/request-payment`: invoiceId, amount, expectedPaid, reason.
- `POST /finance/:tenantId/approve-payment` or `reject-payment`: requestId, reason.
- `GET /finance/:tenantId/payment-requests`: status list, max 200.
- `GET /finance/:tenantId/report`: existing report + salesRevenue, drawer, taxPayable, servicePayable, recordedOperatingResult, provisional balanceSheet and drawerRemittances. Scope SHARED_CASH_LAB_PARTIAL_OPERATING_RESULT. Cumulative only, costs recognized when cooked, including unpaid/wasted food; no complete P&L/COGS, statutory balance sheet, consolidated report or period filtering. Transfer clearing net may be negative at one outlet. All previous limitations carry forward.

## Evidence
25 new HTTP/SQLite tests; 611 full desktop tests. Actual repeated demo against same DB: sale 80,850, change 19,150, revenue 70,000, tax liability 7,350, service liability 3,500, cooking cost 4,000, treasury 155,850, AP 35,000, drawer 0, assets 211,850, liabilities 45,850, equity incl recorded result 166,000. No duplicate posting. See logs. No native/Windows/PG/physical LAN build or exact product acceptance testing. Backend prototype only.
