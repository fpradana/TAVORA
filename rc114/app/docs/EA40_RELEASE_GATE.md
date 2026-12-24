# EA40 release decision — Closed local synthetic pilot candidate

Baseline: EA37 archive. Changes consolidated EA38, EA39, EA40; Android source release number unchanged. No financial business rules or database schema changes in these iterations.

| Gate | Result | Evidence |
|---|---|---|
| Node critical | 91/91 PASS | qa_ea40/critical.tap |
| Node extended | 942/942 PASS | qa_ea40/extended.tap |
| Media | 4/4 PASS | qa_ea40/media.tap |
| Launcher after label update | 5/5 PASS (repeat, not added to totals) | qa_ea40/launcher-focused.tap |
| Landing Chromium | 5/5 PASS, rendered source via set_content | qa_ea40/landing-browser.log |
| Customer Chromium | 12/12 PASS, real HTTP via injected bridge | qa_ea40/customer-browser.log |
| Owner/Ops Chromium | 8/8 PASS, real HTTP via injected bridge | qa_ea40/workspace-browser.log |
| Native Android preflight | BLOCKED, both stages prepared | qa_ea40/android-readiness.json |
| Windows actual host | NOT_RUN | WINDOWS_SMOKE_TEST.txt |
| Direct browser navigation / phone LAN | NOT_RUN on EA40 | EA40_TESTER_MATRIX.csv |
| Physical printer / APK / iOS / AI inference | NOT_RUN | separate gates |
| Production | NO_GO | synthetic only |

Total Node 1037/1037; no skip/fail/cancel. Chromium checks are not direct device or browser HTTP navigation acceptance. Screenshots in qa_ea40/visual. Node environment Linux 22.16.0. Manifest covers distributed bytes only; not a signature. Package excludes generated staging, demo databases and raw temporary QA directories. Historical docs are preserved. Tester acceptance matrix remains NOT_RUN.
