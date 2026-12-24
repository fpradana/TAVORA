# EA218 actual QA evidence

- Node release QA: ALL_NODE_SUITES_PASS, 1132/1132 (critical 186, extended 942, media 4), 106 registered test files, 0 failed, skipped, cancelled or todo. Source unchanged after full suite started; documentation and packaging added later.
- Focused: 53/53 includes seven new tests plus inherited workspace polling, native unified and Android acceptance suites. Counts overlap full regression, not additive.
- Real loopback HTTP: response headers arrived, body intentionally stalled; one synthetic commit, two explicit attempts with original command ID, pending cleared after validated replay. Synthetic idempotent server and in-memory journal in this particular test; inherited native unified tests use HTTP/SQLite. No actual handset.
- 62 mobile TS/TSX files transpiled with zero syntax errors. Four pure TypeScript modules passed standalone strict typecheck. Expo/RN full typecheck, visual layout, runtime and APK not verified.
- Android both profiles: Node/npm/stage PASS (105 stage files each); lockfile, SDK/ADB, JDK 17 and registry BLOCKED. No install, build, device or iOS run. Native UI changes unrendered. Printer simulator inherited Node tests ran; no device printer run or new driver.
- 44 web independent UAT, 52 inherited native device cases and 9 delta cases remain NOT_RUN. No production or design freeze claim.
