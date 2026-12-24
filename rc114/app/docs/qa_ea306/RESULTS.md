# EA306 — executed QA evidence

- EA300 baseline integrity: MATCH, 2,793 files before modifications.
- Full Node regression: 1,232/1,232 PASS (critical 280/280 over 68 files; media 4/4 over 2; extended 948/948 over 51). All 121 registered test files executed in one suite-run orchestration on Linux Node v22.16.0. No skipped, cancelled, todo or failing tests. See summary.json and TAP files.
- Focused 5/5 and final focused 10/10 (EA300/EA306) passed. Final focused run followed distribution wrapper edits. Only preflight validation changes runtime; feature scope and business logic remain frozen.
- New automated test cases: 3 (demo and clean malformed metadata, end-to-end role workflow with receipt/handover and restore). No fake independent UAT results.
- Restaurant-profile cold backup smoke: exact menu and 136 seeded settlements restored, three seed metadata files preserved. Linux CLI smoke: 5 checkpoints passed (read-only clean preflight, startup/lock, shutdown/report, existing preflight, interrupted metadata protection).
- Actual HTTP landing assets and CSP header validated; direct browser navigation unavailable. Static HTTP asset bridge: desktop assets, workspace links, keyboard help, 390/320px overflow checks passed. Screenshots are actual static bridge render, not direct end-to-end browser acceptance.
- EA306 integrity verifier fixture detects changed, missing, extra files. Manifest generated after evidence collection; package verification performed separately.
- Independent UAT 0/66; required 60/60 remain unresolved under proposed localhost scope; formal baseline 0/186 independently verified. Untouched matrix review HOLD. Windows .cmd wrappers not executed on Windows. Android APK, physical printer, iOS and production remain outside current approval. No public deployment or real transactions authorized.
