# DEV 0.90.23 — Foreground KDS polling and synchronization (PARTIAL)

The unified lab remains synthetic, loopback-only, server profile v10. No server schema or offline-lane migration. This is periodic HTTP polling, not WebSocket push or offline multi-device synchronization. No paid services added.

## Behavior
- Kitchen and waiter service: 3 seconds after each completed load. Cashier order list and waiter request/catalog screen: 5 seconds. Fresh load on focus/foreground; timer and stale callbacks invalidated on blur/background. In-flight transport is allowed to settle (existing 8-second timeout per request), never overlapped by another load on that controller; delayed results discarded. Polls do not execute business writes.
- All unified workspaces use the controller for read/mutation serialization, revision checks, pending journal checks, and immediate post-command reload. Checkout, shift, supervisor and receipt views are manual/focus only; voucher quotes and void confirmations remain bound to the loaded revision. No auto-checkout or auto-replay.
- Failed reads keep last data as explicitly stale, lock commands, retry with exponential backoff (3/5s base, first retry 6/10s, capped at 30s). 401/403 clear data and pause until explicit refresh or refocus. Pending command blocks new writes even when reads recover. Existing server version/epoch checks and durable command execution remain authoritative. A stale event cannot submit on a newer revision. If a waiter send is refused by the controller, the current draft is retained; an accepted send still clears the volatile draft as before. Reservation failures, process restart and unsent draft persistence remain open.
- Last successful update time is visible; no false offline payment capability in shared-online mode. Polling pauses while commands execute, then loads latest server state. Multi-endpoint GET snapshots are not atomic, no notification sound, no background push. Existing server truncation limits and manual payment/quote checks remain. Inputs can briefly disable during refresh; real device UX and load measurements pending.

## Evidence (this version)
- 12/12 new tests (11 deterministic scheduler/lifecycle, 1 actual HTTP/SQLite cross-role workflow with durable commands; injected timer ticks, not real mobile networking). 73/73 focused regression including existing commerce, void, admin, command and APK gate tests. See FOCUSED_QA_09023.log.
- Full `npm test` interrupted by 12-second timeout (exit 124); 569 PASS / 0 observed failures, remaining tests not accounted for; not a complete regression. Historical QA_RESULTS.json remains prior-version evidence, not a current aggregate.
- 77 TS/TSX files parsed and relative imports checked, strict standalone polling module and domain core typecheck pass. This is NOT React Native framework typecheck. Staged 101 files. Build stops before dependency install: no lockfile, SDK 37 or ADB. No APK, iOS build or on-device proof.

## Windows verification
1. `RUN_NATIVE_POLLING_QA.cmd` (expect 73 tests). Run `RUN_QA.cmd` without time limit for full regression; retain sanitized result.
2. Start `RUN_UNIFIED_LAB.cmd` then `RUN_OPS_DEMO_SETUP.cmd` in another terminal. Use synthetic accounts locally only. See NATIVE_SHARED_BUILD_DEV_09021.md and current version's `RUN_ANDROID_SHARED_ACCEPTANCE.cmd inspect`, `bootstrap` (or verified exact manifest lock import), `build`, `install`. Do not reuse prior version APK or clear pending sales to install.
3. Execute NATIVE_SHARED_DEVICE_QA_09023.csv on configured device(s); multi-device roles need distinct registered synthetic identities; shared profile remains online-only. Check timing with real latency, network cuts, foreground transitions and conflict handling. Do not mark a case PASS solely from this Node suite. All 186 formal product acceptance still NOT_RUN.

Next: durable draft and transaction recovery. Production NO-GO.
