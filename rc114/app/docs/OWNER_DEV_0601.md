# DEV 0.60.1 — Back Office Completion (partial)

## Run
Extract into a new directory with Node 22.x >=22.13. Start RUN_OWNER_LAB.cmd; optional RUN_OWNER_DEMO.cmd in a second terminal. Open http://127.0.0.1:4308/owner. Use only generated synthetic accounts in demo-data/owner-lab/LOCAL_CREDENTIALS.json. Never share credentials or use merchant data. No npm install needed for this lab. Sign out/in to change role/outlet. Do not move or delete earlier databases.

## New operational routes (prefix /owner)
| Route | Operation | Role / restriction |
|---|---|---|
| /purchases/new | Up to 20 distinct ingredients; compatible units, quantities and costs | OWN/MGR/BUY |
| /purchases/:id/review | Approve/cancel pending PO | OWN/MGR, not creator |
| /purchases/:id/receive | Receive a single outstanding line | OWN/MGR/INV |
| /catalog/new, /catalog/:id/edit | Create/edit menu item, immutable catalog version | OWN/MGR |
| /recipes/new, /recipes/:itemId/edit | Base recipe with multiple components; existing rows preloaded | OWN/MGR |
| /transfers/new, /transfers/:id | Dispatch and inspect stock transfer | OWN/MGR/INV for mutation |
| /transfers/:id/receive | Full receipt by destination | OWN/MGR/INV |
| /counts/new, /counts/:id | Submit and inspect count | OWN/MGR/INV for submit |
| /counts/:id/review | Approve/reject with captured stock revision | OWN/MGR, independent reviewer |
| /invoices/new, /invoices/:id | Record net receipt invoice / detail | OWN/MGR/FIN |
| /invoices/:id/pay | Request payment with expectedPaid; approval center reviews | OWN/MGR/FIN |
| /journal | Filter loaded rows by UTC journal month | OWN/MGR/FIN |

API remains source of truth: tenant/outlet authorization, exact payloads, version checks, atomic journal/stock movements. No new finance or inventory database schema. CSV exports filtered loaded display values only, with escaped quotes and formula prefix protection. XLSX and actual server period reports are not implemented. Recipe editor does not support modifier/variant combinations or more than 20 components. Menu item editor does not edit categories or group definitions. For lost response, retry same pending command in current page; after refresh, verify server outcome before resubmitting. Catalog PUT version guard prevents stale overwrite but no idempotent command result. No persistent pending operation recovery.

## Evidence
- npm test: 631/631 (624 regression + 7 added HTTP checks). QA.log and OWNER_HTTP_QA.log.
- Python Playwright + Chromium injected DOM fixture: 51/51 (31 previous + 20 new); actual CSV file download and responsive 390px form verified in fixture. OWNER_BROWSER_QA.log and JSON. Screenshots are actual fixture renders, not real HTTP browser sessions.
- Actual loopback owner lab started, demo executed twice with identical JSON, deep link shell requested by curl. OWNER_DEMO.log.
- Core tsc and 48 TS/TSX parse/import checks passed; owner JS syntax checked. npm ping failed EAI_AGAIN; no adb. Browser live HTTP, framework builds, native, PostgreSQL and 186 product acceptance cases NOT_RUN. All existing development gates remain.
