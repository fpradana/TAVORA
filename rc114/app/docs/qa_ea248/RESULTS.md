# EA248 actual QA evidence

- EA242 baseline: all 2,581 files MATCH before modifications (`baseline.json`).
- Full Node release QA: ALL_NODE_SUITES_PASS, 1,164/1,164 (critical 217, extended 943, media 4), 111 registered files, zero failures/skipped/cancelled/todo. Includes six new focused presentation tests; do not count twice. Existing native offline adapter and shared receipt tests remain part of the suite.
- New tests cover group max and deselection, invalid/incomplete selections and same catalog quote, held draft label validation and source identity, receipt preview text/width preservation and rejection of corrupt receipts. Receipt preview counts Unicode code points, not printer glyphs or physical dimensions. No UI mutation protocol changes.
- Final syntax transpilation: 68 TypeScript/TSX files PASS. Strict tsc with noUncheckedIndexedAccess on two new modules and imported core dependencies PASS (exit code 0; empty log). Full React Native typecheck not run due to missing dependencies.
- Android staging both profiles PASS; Node/npm PASS; dependency lock, registry, SDK root/platform/tools/ADB and JDK17 BLOCKED. APK NOT_BUILT; device, printer, native UI, iOS NOT_RUN. No production or independent acceptance.
- Nine additional UAT cases NOT_RUN. Native changes limited to presentation; no API, schema or settlement changes, no new dependencies. No design freeze or hardware printer integration.
