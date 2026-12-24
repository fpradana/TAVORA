# DEV 0.90.2 — Unified operational workspace

This is a dependency-free synthetic web client, not React Native or Next.js production UI. It uses the same unified SQLite backend as owner and SaaS, with authenticated device scope. Server remains loopback and CSP disallows external scripts. No schema change.

## Run
1. Node 22.x, `RUN_UNIFIED_LAB.cmd`.
2. `RUN_OPS_DEMO_SETUP.cmd` in second terminal. Creates independent synthetic tenant with inventory and recipes. Uses real API; incomplete setup marker blocks repeat. Do not delete marker blindly. Credential file is local only.
3. Separate tabs `/ops` (WAIT/CASH/KIT) and `/owner` (owner); tenant and outlet ID are common. Device credentials differ. Use test data only.
4. Waiter selects table, guests, rice and tea, optional egg. Submit and acknowledge. Cashier refreshes requests, accepts, acknowledges. Kitchen refreshes, starts, then ready. Waiter refreshes serving, marks served. Cashier opens bill, enters tender, acknowledges confirmed result. Owner refreshes report.

## Routes
`/ops`, `/ops/waiter`, `/ops/waiter/new`, `/ops/cashier`, `/ops/cashier/:id`, `/ops/kitchen`, `/ops/service`, `/ops/recovery`. Each loads fresh scoped data; unknown routes/roles display unavailable. Manual refresh is required to see changes by other roles. Occupancy represents active orders, not unaccepted requests; table capacity enforced server-side. Checkout cash-only after all tickets served; amounts recomputed server-side. No promotion, loyalty redemption, digital checkout, shift integration, printer queue, or offline behavior in this UI.

## Recovery
The client persists one exact mutation payload per tenant/outlet/user/device in sessionStorage before navigation to recovery. PENDING sends original payload; UNKNOWN offers same-payload retry; ACK displays server-confirmed result and requires explicit acknowledgement. Definitive 400/404/409/422 rejection can be acknowledged after reviewing data; authentication or network failure remains unresolved. Reloading during in-flight command safely replays same server idempotency key. No new ID generated on retry. SessionStorage only persists in the same tab; not durable across browser closure or storage loss. Device secret/password never stored by UI; bearer token is sessionStorage lab-only. Server is authoritative. No general owner-form recovery or native sync integration.

## QA scope
`RUN_OPS_QA.cmd`: six actual HTTP/SQLite integration scenarios including multi-line modifier, role rejection, pre-serve checkout rejection, stock consumption, settlement replay and financial reconciliation. Node full suite: 732/732. Test amount Rp109,725, paid Rp150,000, change Rp40,275, revenue Rp95,000, balanced ledger; rice 2,800g, egg 18. Direct Chromium navigation blocked by administrator; alternative DOM injection harness passes real HTTP requests through Python binding, simulates route and storage, does not test actual browser origin/network/storage. See actual logs and QA_RESULTS.json for outcomes. Product acceptance remains NOT_RUN (186), release NO-GO.

Final browser results: 79/79 owner fixture regression and 8/8 operational DOM + actual HTTP bridge scenarios, including underpayment inline error, lost response after server commit, exact same payload replay, receipt acknowledgement, table release, wrong-role deep link, and 390px layout. Direct browser navigation remains blocked. Final visual refinement re-ran all eight operational scenarios successfully. Environment diagnostics: DNS_TIMEOUT, no Docker/ADB/Android SDK/dependencies/lockfile. Node 22.16.0 available.
