# QA and release gates

Authority: rc114/README_RC114_START_HERE.txt, rc114/release/rc114/RELEASE_REVIEW.md, rc114/app/docs/EA312_RELEASE_HANDOFF.md, rc114/app/docs/EA300_PILOT_FREEZE.md.

Windows: open Command Prompt from rc114, optional SETUP_QA_OPTIONAL.cmd, then RUN_FINAL_QA_RC114.cmd "%USERPROFILE%\Tavora-QA-01" --confirm-synthetic. Use a fresh external path. Diagnostic: same runner --mode package --confirm-synthetic. No admin, no disabling browser security. For Linux/cloud, equivalent Python command from rc114: python3 -B qa/rc114_handoff.py /absolute/new/qa-run --mode package --confirm-synthetic. Full mode needs Node/SQLite, disk, Pillow and Chromium/Firefox/WebKit loopback probes. Preserve blocked evidence. Use optional QA setup instructions rather than uncontrolled upgrades. Package-only does not run browser/regression.

Independent UAT: copy EA312_PILOT_UAT.csv out of source, execute 60 required cases; P11/P12/P13/P16/P43/P51 excluded for local scope, P15 browser printing and P41 human decision still required. Document actual tester/date/env/evidence. Never claim review script authenticates human outcome. Commercial gate HOLD, formal acceptance NOT_RUN. Pending Windows, direct browser, production backend/tenant RLS, real payment, printer, LAN, Android/iOS, security/endurance/install/upgrade and product acceptance. No public deployment or real financial transactions. Only owner can authorize change of scope.

Report results with PASS / FAIL / BLOCKED / NOT_RUN explicitly, historical versus fresh. Do not infer production authorization from package integrity, automated tests, a synthetic demo or human-review readiness. No raw local-stage/database/user profile in exported evidence. Inspect logs before any explicit export.
