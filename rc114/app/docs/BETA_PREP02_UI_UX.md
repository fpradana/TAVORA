# TAVORA BETA 0.1 — PREP 02: Operational usability

Scope: improve the local synthetic web preview without expanding the feature scope or changing financial, authorization, SQLite schema, or native runtime versions. Run `RUN_BETA_LOCAL.cmd` as in PREP 01; Node 22.x >=22.13. Open `/beta`. Use a fresh synthetic installation; do not copy credentials or databases into distribution packages.

## Changes
- Cashier: incoming requests first, open bills next, then combined checkout and table overview. Counts show requests, open bills, and tables without a bill (not a reservation guarantee). A table without a bill but with a pending request displays the pending status. Server remains the authority.
- Waiter: explicit manual refresh, more specific inline required/range/pattern/integer validation, appropriate numeric keyboard hint. If durable browser storage fails when sending a waiter request, retain the cart and re-enable submit. No new mutation may be issued without successfully checkpointing its command.
- Operations: status-specific styling with text, touch targets, recovery active navigation, role labels, busy label, and clear explanation of focus-paused auto refresh. All existing role permissions and server checks preserved.
- Owner: mobile header wrapping, readable touch targets, beta guide link for unified mode, clarification of credential file. Existing forms and routes unchanged.
- Landing page: first-test sequence by role; no credentials embedded. A separate tab per role is still required.

## Evidence
- `BETA_PREP02_HTTP.log`: actual HTTP/SQLite regression.
- `BETA_PREP02_OWNER_DOM.log`: Chromium injected DOM with fixture responses and mocked routing/storage.
- `BETA_PREP02_OPS_DOM.log`: Chromium injected DOM + actual HTTP bridge, before the final minor table-status/grid and busy-label polish; not direct-network browser E2E.
- `BETA_PREP02_FOCUSED_DOM.log`: focused final-source Chromium HTTP bridge including simulated local storage failure, cart recovery, successful retry, cashier layout and 390px viewport. Browser routing/storage are simulated.
- `screenshots_beta_prep02/`: synthetic fixture/HTTP bridge screenshots. `regression_` files predate final minor polish; original earlier evidence remains unchanged.

## Known gaps / next gate
No APK, real printer, Windows launcher execution, native/offline device acceptance or direct browser network verification on this environment. Direct browser network was blocked in PREP 01; full regression not rerun for PREP 02. All formal product acceptance still pending. Other workflows have not been comprehensively redesigned. No real sales, customer data or payments. Next: PREP 03 hardware and Android build, then critical QA and closed beta. Do not add advanced accounting before beta.
