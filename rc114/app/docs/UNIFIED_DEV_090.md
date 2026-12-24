# DEV 0.90 — Unified runtime (PARTIAL)

This is a synthetic, loopback-only, cash-only integration lab, not a production release. It reuses the actual SaaS and operational HTTP handlers and one `labDb` transaction queue. The original SaaS, payment, owner, and native profiles remain separate and unchanged in scope. No migration of historical data is attempted.

## Run on Windows

Node.js 22.13+ within major 22; no npm install needed for this lab. Run `RUN_UNIFIED_QA.cmd` for the isolated nine-scenario HTTP integration suite (temporary database automatically cleaned). `RUN_QA.cmd` runs the full 717-test regression. To explore manually, start `RUN_UNIFIED_LAB.cmd` (port 4310); in another terminal run `RUN_UNIFIED_OPERATOR.cmd plans`, `merchants`, or `billing`. Operator secret is generated at `demo-data/unified-lab/OPERATOR_LOCAL.json`; never share it. This is a new database, not an upgrade of an older lab. Do not run with real customer or merchant data.

To provision, create a local JSON input file OUTSIDE the source folder with the following keys: `commandId` (UUID), `plan` (`RESTAURANT` or `MULTI` for table admission), `name`, `outletName`, `username`, `displayName`, `password` (strong synthetic password). Run `RUN_UNIFIED_OPERATOR.cmd provision path-to-input.json`. The returned tenant/outlet IDs are needed for login. Delete the local password input file when no longer required; do not send it in QA logs or archives. See `tests/unified.test.mjs` for the full working request sequence. A `STARTER` merchant can provision limited resources but may not submit new waiter requests. Other operational features are NOT fully gated by plan.

## Boundary and guarantees verified

- Provisioning subscription, tenant, outlet, owner, six operational profile flags, and command record is atomic. New outlets activate the same flags inside the outlet transaction. Catalog, users, devices, ingredients, recipes and authority are configured via existing authenticated APIs (no automatic data seeding).
- Unified requests use existing role, tenant, and outlet checks. Operator token is not a merchant session. All routes reject foreign Host and any Origin; no browser app shell at this port.
- Subscription admission check runs inside the same transaction as NEW waiter request insert, after replay lookup. STARTER, expired, suspended block new waiter requests. Existing requests may be replayed, accepted, cancelled or drained; existing orders may be completed and paid. Other APIs are not fully entitlement-gated; no enforcement claim beyond new waiter admission and quotas. No grace-period or production billing policy.
- Test proves dynamic restaurant provisioning, purchase/approval/receipt, frozen recipe, waiter submit, cashier acceptance, KDS transition, settlement while suspended, and tenant-isolated financial report. Result: 2 rice at Rp35,000 -> Rp80,850 total, Rp19,150 change, Rp70,000 revenue, Rp4,000 recorded costs, Rp56,000 inventory and zero balance-sheet difference. No real money.
- Digital payment disabled in unified runtime: previous payment simulator secret is single-tenant scoped. Old owner bootstrap is single-tenant and intentionally not exposed. Printer CLI remains on previous profile. Native app not wired to new runtime. No real LAN/cloud, migrations, or PostgreSQL RLS validation.
- Legacy control-plane DB is rejected read-only before operational schema initialization. Unified DB is rejected by old SaaS bootstrap. Fresh initialization failure leaves incomplete profile requiring a new directory after preserving existing files; no silent reset. Marker and per-outlet profile checks are not a production migration system.

## QA and audit

`UNIFIED_QA.log` = nine new tests, `QA.log` = full regression; `OWNER_BROWSER_QA.log` = existing 69 fixture DOM checks. `REQUIREMENT_AUDIT_090.csv` = 67 explicit requirement review rows; `ACCEPTANCE_AUDIT_090.csv` = 186 original cases with related module evidence and specific remaining gates. No acceptance case has been promoted to PASS. Review is desk assessment, not an exhaustive security/source audit or actual execution of all acceptance steps.

## Next gate

DEV 0.90.1: dynamic tenant-aware browser shell and checkout, persistent command recovery, first live end-to-end acceptance subset; unify local/direct POS and shared order financial paths without mixing ledgers, then multi-tenant payment provider isolation. Run Android build on available SDK/registry environment; keep production gates explicit.
