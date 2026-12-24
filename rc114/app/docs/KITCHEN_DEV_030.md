# TAVORA DEV 0.30 — Kitchen Management (PARTIAL)

## Scope and authority
Use a new synthetic `demo-data/kitchen-lab` directory. Start `RUN_KITCHEN_LAB.cmd` (loopback 4303; stop any other shared server occupying this port). In a separate terminal run `RUN_KITCHEN_DEMO.cmd` to activate authority, configure HOT/ BAR and accept one synthetic request with rice/egg and tea. The script uses actual HTTP identity tokens, revokes them on exit, and prints only ticket data. Running again returns the same tickets (provided the initial catalog/routing and demo order remain compatible); it does not create another bill. No credentials or databases are distributed. On Linux use `node apps/integration-lab/run-kitchen.mjs` and `node scripts/kitchen-demo.mjs`.

Kitchen credentials are generated locally in `demo-data/kitchen-lab/LOCAL_CREDENTIALS.json` (`kitchen` object, tenant/outlet IDs top-level). Never share the file. After the existing `SETUP_ANDROID_ISOLATED.cmd`, start the above lab and run `RUN_ANDROID_KITCHEN.cmd emulator` or `RUN_ANDROID_KITCHEN.cmd usb`. The launcher checks the kitchen profile and sets API port 4303 (USB reverse, emulator 10.0.2.2). Native profile login permits waiter/KDS only; use the HTTP demo for acceptance, not the local cashier UI. This is source preparation, not an observed Android run. No direct physical LAN access; HTTP loopback synthetic only.

## Data flow
Waiter request -> Shared Authority accept -> quote against current trusted catalog -> one order, one ticket per station, immutable ticket snapshot, and history in same SQLite transaction -> KDS queue -> PREPARING -> READY -> SERVED. Void by authorized supervisor cancels all tickets atomically unless a ticket has already been served. No shared settlement. The station mapping chooses nearest configured ancestor category; unmatched goes to GENERAL. Config edits apply only to future tickets, and old tickets retain their station and config version. No retrospective dispatch for orders created in older versions. Snapshot intentionally excludes prices.

## API (only shared mode)
All paths `/api/v1/kitchen/:tenantId/...`; bearer token needed, outlet derived from session.
- GET `routes`: owner/manager no device, returns `{version,routes}`.
- PUT `routes`: `{expectedVersion,routes:[{categoryId:"food",station:"HOT"}]}` (replace mapping, 100 max, active category, unique IDs, uppercase station codes).
- GET `tickets`: active queue, authority, serverTime, truncated. GET `history`: served/cancelled, same envelope; max 200 records. Operational pos/waiter/kitchen devices can read within outlet, no station-level ACL.
- GET `tickets/:ticketId`: snapshot + ordered history.
- POST `transition`: `{commandId,ticketId,version,epoch,status}`. KDS role/capability for PREPARING, READY; pos/waiter for SERVED. Version and epoch must be current, duplicate identical command by same actor/device returns previous result. Unknown/stale/malformed/unauthorized rejected. Cancellation only through shared void, not arbitrary ticket action.

## UI source
`/kitchen`, `/kitchen/history`, `/waiter/service`. Responsive cards, station filters, polling while focused (5s), stale/offline indication, explicit manual refresh, age label with fixed 15-minute illustrative overdue threshold, and retry of an ambiguous response using same command ID while mounted. No native validation. Pending command not persisted after screen/app termination; on restart inspect current ticket status. No per-station permission assignment, KDS print jobs, actual timer alarms, added orders, partial cancellation, or actual financial settlement. A cancelled ticket is retained in history. A served ticket blocks ordinary void to avoid silently erasing fulfillment; manager reversal/waste workflow still pending.

## Verification
`RUN_QA.cmd` / `npm test` (desktop suite), `node --test tests/kitchen.test.mjs` (new HTTP/SQLite tests). See `KITCHEN_QA.log`, `KITCHEN_DEMO.log`, `QA.log`, `QA_RESULTS.json`. 186 exact PRD acceptance cases remain NOT_RUN. Physical devices and native build remain blockers. No source code is claimed production ready.
