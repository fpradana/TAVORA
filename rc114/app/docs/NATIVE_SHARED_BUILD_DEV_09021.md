# DEV 0.90.21 — Standalone Android Shared QA (PARTIAL)

New isolated Android shared-online acceptance build `id.tavora.sharedqa` for synthetic cashier, waiter and KDS. Existing `id.tavora.offlineqa` remains separate, for dedicated cash offline only. Both use the same canonical app source; separate staging directories, build evidence prefixes and APK names. Fixed loopback 127.0.0.1:4310, ADB reverse, lab marker and offline flag must match the selected package. The shared variant does not enable offline checkout; no production cleartext exception is intended. The Android manifest plugin is restricted to the two explicitly matched QA packages. Actual manifest generation and framework runtime have not been tested. Server profile v10 unchanged.

## Windows shared QA
Extract into a fresh folder. Node 22.13+ (22.x), JDK, SDK Platform 37, Android build tools, ADB and required NDK must be installed. Start with one fresh synthetic device. Never uninstall or clear an existing installation with unresolved sales.

1. `RUN_ANDROID_SHARED_ACCEPTANCE.cmd inspect`
2. `RUN_ANDROID_SHARED_ACCEPTANCE.cmd bootstrap` to resolve the first lock from npm registry (or `import-lock <path> <sha256>` for an exactly matching lock). Retain the lock. Do not force dependency resolution.
3. `RUN_ANDROID_SHARED_ACCEPTANCE.cmd build` — requires npm ci, Expo check, framework typecheck, bundle export, Android prebuild, Gradle, signed non-debuggable APK with embedded JS bundle. On success only, emits `docs/ANDROID_SHARED_QA_...` with `tavora-shared-qa.apk` and evidence.
4. Start `RUN_UNIFIED_LAB.cmd` and `RUN_OPS_DEMO_SETUP.cmd` in separate terminals. Then `RUN_ANDROID_SHARED_ACCEPTANCE.cmd install "docs/ANDROID_SHARED_QA_..." emulator` (or `usb`). The runner checks the verified APK and selected device, uses ADB reverse port 4310 and refuses overwrite. No Metro runtime required by intended bundled build.
5. Open TAVORA Shared QA manually. Use only local synthetic credentials. Execute all 15 rows of `NATIVE_SHARED_DEVICE_QA_09020.csv`, including failure/recovery cases; record sanitized observations. `RUN_ANDROID_SHARED_ACCEPTANCE.cmd capture "docs/ANDROID_SHARED_QA_..." emulator` captures metadata only, not acceptance. Shared checkout requires server online; an interruption must not fall back to offline cash.
6. Dedicated offline flow continues to use `RUN_ANDROID_ACCEPTANCE.cmd` and its 14 offline scenarios, not the shared variant. Do not use the same enrolled device identity independently on both apps. A successful Android build is not proof of iOS or production readiness.

## Evidence in this release
- 16/16 targeted APK/profile/lock tests (included in 75/75 focused regression).
- 75/75 focused tests across native-stage, android-acceptance, native-commerce, native-offline-access and native-unified.
- Static parser: 73 TS/TSX files parsed, relative imports resolved (generated Prisma client excluded). Not a framework typecheck.
- Full Node regression was interrupted by the execution time limit before its final report; see partial log. Prior DEV 0.90.20 baseline 883/883 backend, 103/103 owner DOM, 12/12 operational bridge is historical, not a DEV 0.90.21 result. No fresh browser regression claimed.
- Actual preflight both variants: stage and Java pass; missing lockfile, SDK platform 37, ADB. Shared build attempt fails closed on LOCKFILE_MISSING. No APK, no physical acceptance. All 186 formal product scenarios remain NOT_RUN.

Next: real Windows build and device evidence; native receipt detail, supervisor void and polling remain separate feature work. Production NO-GO.
