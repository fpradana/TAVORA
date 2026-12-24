# EA224 — Native shift readiness and command recovery

Baseline EA218. Existing Android identity 0.90.27 retained. This is a synthetic lab source release, not a native build or production certification.

## Delivered scope
- EA219: offline checkout exact-cash shortcut and live change preview using existing integer `parseCash`. Does not auto-submit.
- EA220: offline shift readiness derived from live/closed/sealed state, displayed open bills, active draft and held drafts; preview counted cash variance. Existing minimum cash and required reason rules preserved. The status query returns at most 100 orders with open orders first; displayed count is the loaded count, not a new server-side total. Actual close still validates in the core.
- EA221: sync status distinguishes local seal from confirmed closing; conflicts and unacknowledged events are displayed. Local seal does not disable explicit finalize replay when the queue is empty. Online identity still required. No auto-delete, retry loop, or new protocol.
- EA222: recovery view uses focus/foreground generation and a synchronous single-flight guard. Fresh reads clear the displayed command; stale completion cannot publish old UI state. Replay and status/review commands now bind to the exact displayed durable record (scope, path and payload) under the existing command lock. A changed record requires reload. Recovery remains explicit; no automatic mutation replay.
- EA223: offline online-request transport now also bounds the complete body with the existing deadline helper (10 seconds), including adapters that ignore abort; preserve existing authorization denial and session checks. Accessible status and cash feedback. Native layout not rendered in this environment.
- EA224: focused pure logic tests, source syntax/strict core typecheck, real HTTP synthetic replay smoke, full Node regression and source-bound package verification. Android preflight refreshed for both profiles.

## Handoff
Follow `EA218_NATIVE_RECOVERY.md` for exact prerequisites and build/install workflow. The Android preflight is still blocked by lock, registry, Android SDK/ADB and JDK 17. Do not claim APK or device pass. Use an isolated synthetic lab and preserve existing data and matching stage marker. Existing device cases and `EA218_NATIVE_DELTA_UAT.csv` remain NOT_RUN; use `EA224_NATIVE_DELTA_UAT.csv` for additional cases. Use the EA206 pilot guide for web UAT. No real transactions, production approval or printer acceptance.

## Compatibility
No API route, database schema, settlement engine, signed event format, application dependency or native package version changes. Earlier source remains an independent rollback copy; take a verified backup before trying a new release. SHA-256 manifest is source integrity, not a signing authority.
