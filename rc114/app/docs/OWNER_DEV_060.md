# DEV 0.60 — Back Office & Owner

## Run (Windows)
1. Extract into a new directory; Node 22.x >=22.13 is required. `RUN_OWNER_LAB.cmd` starts loopback HTTP port 4308. No npm install required.
2. Optional: run `RUN_OWNER_DEMO.cmd` in a second terminal once to seed a repeatable synthetic sale, inventory receipt and finance journal. This modifies only the owner lab database. Do not point at an existing merchant DB. 
3. Open http://127.0.0.1:4308/owner. Use the synthetic account from `demo-data/owner-lab/LOCAL_CREDENTIALS.json`. The owner may choose either outlet; staff membership is checked by server. Never distribute credentials or database. Use the buyer to submit a PO, owner to approve, inventory staff to receive; finance user submits expense, owner reviews. Sign out between roles.
4. `RUN_QA.cmd` runs Node tests. `python tests/owner-browser-qa.py` requires Python Playwright and Chromium and uses an injected DOM harness, not a live browser server test. Demo log must be available (included).

## Scope and routes
All routes below have `/owner` prefix. Actual web app serves HTML/CSS/JS from the same host as APIs. Session is verified on every page load and all protected API operations use server-side tenant/outlet/role checks. SessionStorage is a lab-only design choice; no production browser security sign-off. Direct browser HTTP navigation blocked in the authoring environment (`ERR_BLOCKED_BY_ADMINISTRATOR`), so no browser end-to-end claim.

| Route | Function | Scope |
|---|---|---|
| `/` | Dashboard | Real cumulative API report |
| `/kitchen` | Per station performance | Read |
| `/catalog` | Versioned menu | Read |
| `/stock`, `/stock/new` | Stock list and ingredient creation | Read/create |
| `/recipes` | Estimated recipe cost | Read |
| `/purchases`, `/purchases/new`, `/purchases/:id` | PO list/create/review/receive | Single-line form; backend supports multi-line |
| `/transfers`, `/counts` | Stock transfers/opname | Read |
| `/finance`, `/sales`, `/journal`, `/invoices` | Reports and history | Read cumulative |
| `/expenses`, `/expenses/new` | Expense list/submission | Read/create |
| `/approvals`, `/approvals/expense/:id`, `/approvals/payment/:id` | Maker-checker reviews | Independent approver |

The user sees loading, empty/no-results, bounded list truncation, error/retry, required indicators and inline client validation. Server errors without field identifiers appear at form level. Review and receive share the PO detail route, not separate URLs. Same-command retry is supported only while the form remains mounted; inspect actual records before a new submission after an ambiguous response and refresh. Do not use real money, credentials or merchant data.

## Verification
Actual Node HTTP tests use isolated SQLite with generated credentials; owner demo uses actual server and API. Chromium DOM tests use injected app source, mock fetch/storage/navigation and report fixture taken from actual demo output. Screenshots are DOM render fixtures, not real-origin E2E screenshots. `docs/OWNER_HTTP_QA.log`, `docs/OWNER_BROWSER_QA.json`, `docs/OWNER_STATIC.log`, `docs/QA.log` record evidence. Full framework build and PostgreSQL/native still blocked. No product acceptance status upgraded.

Next: DEV 0.60.1 full operational forms and granular subroutes, actual browser E2E, persistent command recovery, real export/period reports, and production framework integration when environment permits. Preserve all previous gaps.
