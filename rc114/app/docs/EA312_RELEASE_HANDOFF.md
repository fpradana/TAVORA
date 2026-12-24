# EA312 — final closed web pilot candidate

Feature freeze EA300 retained. EA306 source integrity verified before changes. This package is for supervised evaluation on a trusted Windows host, localhost and synthetic data only. No public deployment, LAN, native application, physical printer or real payment authorization. Do not run as administrator.

## What changed since EA306
- EA307: audit previous manifest and ZIP portability (case collisions, Windows-invalid names, archive CRC).
- EA308: shared metadata validation includes the operator credential format in preflight; restart checks the actual existing database's unified profile, active outlet and operator hash under the startup lock before opening writable storage. Rejects even mutually matching but wrong tenant/outlet metadata. No automatic repair, deletion or re-provisioning. Preflight remains structural, not database certification.
- EA309: two automated scenarios (clean/demo) exercise wrong outlet, malformed operator, mismatched operator, byte preservation and recovery. Existing test runner registers the new scenarios.
- EA310: current integrity and QA Windows wrappers; one current start guide and untouched UAT copy.
- EA311: regression and packaging checks, including extracted package startup on Linux if recorded in QA evidence.
- EA312: handoff and release decision; no feature expansion. Actual results: `qa_ea312/RESULTS.md`.

## Installation and first evaluation
1. Install Node 22.x >=22.13. Extract into a new short user-owned folder (e.g. `C:\Users\<you>\TavoraPilot`); avoid Program Files and overwriting EA306. Source-only, no npm install required for local web.
2. Run `START_PILOT.cmd`. It verifies the EA312 manifest and checks the host, then starts with manual login and opens the localhost page. If the browser does not open, use the READY URL. Stop on any failure. No bypasses.
3. Read role credentials locally in `demo-data/beta-restaurant-demo/OPS_DEMO_LOCAL.json`. Do not share credentials, database or token logs. Follow `EA300_PILOT_FREEZE.md` for workflows. EA300 shown on landing is the frozen feature baseline, EA312 is the distribution candidate.
4. Optional `RUN_PILOT_QA.cmd` runs disposable smoke tests, not UAT.
5. Copy `EA312_PILOT_UAT.csv` outside the extracted source. Run 60 required cases; six excluded scope cases P11/P12/P13/P16/P43/P51 may remain NOT_RUN. P15 browser printing and P41 human decision remain required. Record actual evidence, tester, environment, date and severity. No real data.
6. Review the copy using `node scripts/ea300-pilot-review.mjs --local-web-only "C:\path\tester-copy.csv"`. HOLD or INVALID blocks pilot approval; READY_FOR_HUMAN_REVIEW is only structural. Never claim it authenticates results.
7. Stop with Ctrl+C. Back up only after normal shutdown. Follow EA306 handoff and EA300 freeze docs for cold snapshot/restore. Never overwrite or delete existing data.

## Gate decision
- Independent UAT: 0/66, 60 required unresolved. Formal baseline acceptance: 0/186. No invented evidence or waiver.
- Actual Windows installation and direct end-to-end browser UAT: pending.
- Limited synthetic evaluation candidate: handoff for acceptance testing, not authorization for operational use.
- Operational/production release: NO_GO. APK/iOS, printer, real payments and deployment not approved.
- Stop feature iterations. New work should correspond to a demonstrated acceptance defect or an explicitly approved scope change.
