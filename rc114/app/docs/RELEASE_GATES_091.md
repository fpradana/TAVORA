# DEV 0.91 — release gates and prioritized integration plan

Audit-only checkpoint. Executable baseline remains 0.90.27 (package version 0.0.9027). All existing historical test and migration evidence remains intact. Do not interpret the audit label as a new native APK version. No business logic or dependencies changed.

## Decisions
- Beta target proposed: a closed, synthetic-data, cash-only restaurant pilot on Android plus a back-office browser, with an explicitly supported dedicated offline terminal mode. Shared terminals must not silently accept offline orders/payments. This is a proposed scope, not a relaxation of the full original PRD. No actual merchant money, external providers, or production deployment until appropriate gates pass.
- Original product scope includes 67 requirements: 42 P0, 14 P1, 11 P2. All 63 partially implemented and 4 missing remain open. Native source is not a native test. Separate lab implementation is not unified parity.
- Keep unified lab cash-only until mixed tender is integrated into the same authority and all financial invariants are verified. Preserve exact replay, immutable journals and independent approval. No simulated payment presented as real payment.

## Ordered closure backlog
| ID | Target | Deliverable / prerequisite | Observable exit gate |
|---|---|---|---|
| B01 | 0.92.1 | Android acceptance dependency lock, SDK/JDK/ADB, both APK variants | Verified exact locks, Expo dependency and framework typecheck, bundle, signature, installed digest; cold start without Metro; physical/emulator evidence |
| B02 | 0.92.2 | Run 14 dedicated offline + 38 shared-device scenarios; fix observed defects | Each scenario with exact APK hash, device/OS, expected/actual and sanitized evidence; process kill, offline PIN and replay; no duplicate sale |
| B03 | 0.92.3 | Integrated cash operations: cashier drafts, shared hold, table move/split/merge, line void | Version and role denial, stale/concurrent commands, item/amount conservation and no duplicated tickets; native plus live HTTP |
| B04 | 0.92.4 | Cash-in/out and shift reporting, active drawer refund, permanent rejected-paid correction | Balanced immutable journals, independent approval, no duplicate payout, clear exception disposition and cash completeness |
| B05 | 0.92.5 | Physical receipt queue, reprint, printer setup and LAN authority | Real test printer, uncertain delivery recovery without duplicate charge, disconnected WAN and no split brain |
| B06 | 0.92.6 | Live back office, default fetch, pagination, durable command recovery, roles and catalog | Real browser against same unified API; direct routes, scope/role, field validation, cross-tab recovery, audit and no leaking data |
| B07 | 0.93 | Stock/procurement and period-based sales, shifts, margin, exports | Reconcile independently computed totals, physical stock/count scenarios, tenant-scoped complete exports and timezone boundaries |
| B08 | 0.93.x | Unified mixed tender/digital simulator, refund allocation and provider reconciliation | All tender sums, verified capture, clearing/drawer, partial and mixed refunds, capture exception workflow; no real provider claims |
| B09 | 0.94 | Persistent production backend and auth | Actual PostgreSQL migration chain/restore, RLS direct-role tests, secrets rotation and trusted issuer, production transport and support access controls |
| B10 | 0.94.x | Full original scope, remaining P1/P2: reservation, production batch, QR self-order, delivery integration, commercial SaaS | Explicit functional/negative tests with actual supported runtime; external provider approval and verified integration where applicable |
| B11 | 0.95 | Beta acceptance, including iOS if offered | Separate iOS build/device evidence; all in-scope P0 cases pass, no open critical/high defects, tested backup/restore and incident runbook; user approval of any deferred scope |
| B12 | 0.99/1.0 | Release candidate/commercial | All 186 exact PRD cases passed or explicitly approved scope change; security and financial review; operational support, rollback, observability and real payment provider approval where applicable |

B01 is an external environment dependency. Do not repeat artificial version bumps to claim native progress. While blocked, B03/B04/B06 can progress as synthetic source/lab work, with clear labels. B02 must not be marked PASS on Node tests. Dates and staffing are intentionally not estimated.

## Immediate Windows device handoff
Use the original 0.90.27 runtime in this archive. Read `NATIVE_BUILD_GATE_DEV_09017.md`, `NATIVE_SHARED_BUILD_DEV_09021.md` and later device case files. Fresh extraction; synthetic data only. Configure Node 22, supported JDK, Android Studio SDK Platform 37, platform tools and required Gradle/NDK. Run `RUN_ANDROID_ACCEPTANCE.cmd inspect` and `RUN_ANDROID_SHARED_ACCEPTANCE.cmd inspect`; bootstrap a verified dependency lock explicitly; build only after preflight passes. Follow the existing runner documentation for install and observations. Do not use --force, delete pending data, reuse real credentials, or share secrets. Provide sanitized preflight and build logs; no need to share .env or databases. Separate iOS acceptance is required on an appropriate macOS build environment.

## Evidence boundaries
- `QA_FULL_091.log`: current Node regression run, not device acceptance.
- `QA_RESULTS_09027.json`: previous runtime evidence, including 109 mocked HTTP Chromium DOM scenarios, not live E2E.
- `REQUIREMENT_AUDIT_091.csv`: representative source and related tests for 67 requirements, not exhaustive code review. `ACCEPTANCE_AUDIT_091.csv`: all original scenarios with status NOT_RUN, actual result/evidence fields ready for real execution. `ROUTE_INVENTORY_091.csv`: file routes and declared owner navigation; no UI screenshot or usability claim. Missing = no implementation identified in the audited scope, not proof of absence in every file.
- Every scope requires product acceptance. Do not merge old/new test totals or treat 936 regressions as 936 formal product cases.
