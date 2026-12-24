# DEV 0.20.1 — Shared Authority & Waiter Handoff (PARTIAL)

## Operating boundary
This is an opt-in, loopback-only synthetic HTTP lab using the existing identity/catalog/waiter services and one SQLite authority database. Run `RUN_SHARED_LAB.cmd` (port 4303, fresh separate `demo-data/shared-authority-lab` directory); the normal integration bridge on port 4300 does not expose shared mutation routes. Do not connect native POS to this lab or expose it on LAN. No actual payment, financial ledger, cloud authority transfer, KDS dispatch, TLS, independent hub service identity, physical LAN or device testing. Legacy local table assignments are separate and must never be interpreted as the same outlet occupancy. A copied database can still create split brain; no clone protection or cross-host fencing. One database is the sole authority for this lab.

## Protocol
All paths below have prefix `/api/v1/shared/:tenantId/`. Use Bearer session from existing identity login. Session is resolved on each request including replay; role/device scope and active tenant/outlet checked in the same transaction. Status and configuration are for the authenticated session's outlet only. No timeout-based election or automatic fallback.

| Method/path | Body | Role / result |
|---|---|---|
| GET authority | none | operational cashier/waiter or owner/manager admin; `{epoch,state}` |
| PUT authority | `{expectedEpoch,state}` | owner/manager without operational device; activate initial epoch, pause/resume same authority; CAS |
| GET orders | none | cashier-capable terminal; current open order list and authority |
| POST accept | `{requestId,commandId,epoch}` | cashier-capable terminal; current catalog re-quote, atomic order creation |
| POST void | `{orderId,commandId,epoch,version,reason}` | owner/manager/supervisor with cashier-capable device; unpaid lab order void, table released |

State starts UNCONFIGURED epoch 0, activation increments epoch, pause increments epoch and denies all new mutations, resume increments epoch and rejects stale commands. A committed replay returns its original response even after pause, provided session and original actor/device are valid. Configuration itself uses CAS, not command replay; re-read state after uncertain response. Epoch is a fencing value in one database only, not a distributed lease. There is no authority handoff to a different machine. The server is not authenticated to clients via TLS in this lab.

Accept uses request body stored at submission, checks cancellation and prior acceptance, requires current catalog version, verifies active area/table and capacity, recomputes line prices and tax/service, compares quote with stored result, checks occupied table and inserts one shared order, command result and audit atomically. The request status is derived by join (ACCEPTED takes precedence; waiter cannot cancel after acceptance). Unique scoped request ID and partial unique active table index protect against competing writes. Distinct pending requests for occupied table remain pending; no automatic append/merge. Void releases only an unpaid lab order and retains request/order history; audit plus immutable command record preserve actor and reason. Orders have no settlement route. List is scoped to outlet and currently unpaginated; no authoritative floor plan, table cleaning, waitlist, or reservations.

## Reproducibility
`node --test tests/shared-authority.test.mjs` provisions temporary synthetic data, starts loopback HTTP, and exercises the actual API. `RUN_QA.cmd` runs all suites. Manual API workflow: start the separate lab, use generated LOCAL_CREDENTIALS.json locally to login owner/cashier/waiter via `/api/v1/identity/:tenantId/login`; owner activates authority with epoch 0; waiter submits request using existing `/api/v1/waiter/:tenantId/requests`; cashier reads inbox, then POST accept with epoch 1 and unique commandId; reissue same command and inspect orders. Two distinct terminals need separate enrolled credentials (tests create them using AuthService). Never send credentials or database files. Native UI remains unchanged, and manual Windows runner not verified.

## Next
DEV 0.30 kitchen ticket/KDS lab: dispatch immutable order-line snapshots from shared authority, idempotent ticket creation, per-station state and role guard, reprint/retry behavior and audit, no automatic stock decrement before inventory ledger. Keep actual Android, PostgreSQL, secure keys, authenticated LAN, full financial settlement, authority transfer/reconciliation and all 186 PRD acceptance cases as explicit open gates. Do not use live restaurant data.
