# EA236 actual QA evidence

- Baseline EA230: verified 2,541 source files against prior manifest before modification; MATCH (baseline.json).
- Full Node release QA: ALL_NODE_SUITES_PASS, 1,152/1,152 (critical 205, extended 943, media 4), 109 registered test files; zero failures, skipped, cancelled or todo. Full run on final application source. Eight additional tests versus EA230 (7 new pure logic cases, 1 actual backend receipt list case).
- Focused tests 35/35 (EA218/224/230 recovery and worklist, native receipt/void integration and EA236 presentation); overlap full regression. Actual HTTP shared lab test validates scoped receipt summary against immutable receipt and confirms a different cashier device receives no receipts; finance report before/after equal. No production data.
- Layout algorithm: 0–1600 dp sampled at 7-dp increments, 5 font scales and 3 column caps, no computed grid overflow. Not an actual RN renderer measurement. Queue stress: 160,000 synthetic event objects, minimum/counts verified; duplicate sequence rejected for report. Not a native performance benchmark.
- 65 TypeScript/TSX files syntax-transpiled, no errors; strict noUncheckedIndexedAccess typecheck for native-presentation.ts and native-worklists.ts passed. Empty pure-core-typecheck.log reflects tsc exit code 0.
- Android preflight: both profiles staged, Node and npm PASS; lockfile, registry, SDK/ADB and JDK17 BLOCKED. APK NOT_BUILT, full RN typecheck and device renderer NOT_RUN. No printer/iOS acceptance.
- Nine new device UAT cases NOT_RUN. Existing independent web/native UAT remains open. No production acceptance or design freeze. No new dependency or schema/API/settlement change.
