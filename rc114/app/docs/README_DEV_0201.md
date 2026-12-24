# TAVORA DEV 0.20.1 — Shared Authority & Waiter Handoff (PARTIAL)
Synthetic local development only. No production data or payments.

## First Android run (Windows)
1. Install Node 22.x >=22.13 and Android Studio/SDK/JDK; run `RUN_DIAGNOSTICS.cmd`.
2. Run `SETUP_ANDROID_ISOLATED.cmd`. It stages the same canonical mobile code and four shared packages into `.native-lab/mobile`, then resolves only this workspace, checks Expo compatibility, typechecks and exports an Android JS bundle. Internet is required. No Docker, PostgreSQL, Prisma or Next.js install in this path.
3. Run `RUN_INTEGRATION_LAB.cmd` in a second terminal; keep it open. Read `demo-data/integration-lab/LOCAL_CREDENTIALS.json` locally; never share the credentials.
4. Start one emulator or connect one authorized USB device. Use `RUN_ANDROID_ISOLATED.cmd emulator` or `RUN_ANDROID_ISOLATED.cmd usb`. The preflight checks ADB selection and the lab API; USB mode sets ADB reverse for port 4300 and Metro 8081. The command requests an Expo development build, not a release APK.
5. Execute the manual workflow in `docs/NATIVE_BRIDGE_DEV_0105.md` and record results against `docs/NATIVE_GATE_DEV_0104.md`. Only use synthetic data. Do not clear existing app data or downgrade an active database.

If setup fails, retain the failing step and sanitized error text. Share `docs/ENV_DIAGNOSTICS.json`, not .env, credentials, databases, or unreviewed npm/ADB logs. The isolated stage is generated, not a second canonical source: changes must be made to the canonical root and a new stage prepared. Keep successful lockfiles, and preserve existing staging directory instead of deleting it blindly. See `docs/NATIVE_STAGE_DEV_0106.md` for details. Full backend setup remains in `docs/README_DEV_0104.md`.

## New lab workflows
Use only a fresh synthetic lab directory for the new waiter credentials and table fixture. Cashier: save a DINE_IN bill, open its detail, then choose/move a local table; `/pos/tables` shows this terminal only. Waiter: use generated waiter login with tenant/outlet IDs; submit a request online and view/cancel it. Cashier inbox is read-only; no actual order is created by waiter request. See `docs/TABLE_WAITER_DEV_020.md`.

## Shared authority lab (new, separate from Android path)
Run `RUN_SHARED_LAB.cmd` for a separate synthetic loopback HTTP service on port 4303. Use the API workflow in `docs/SHARED_AUTHORITY_DEV_0201.md`; do not point native POS at it. Central request acceptance, occupancy, pause/resume epoch and unpaid void are tested on desktop; no shared financial settlement, authenticated physical LAN, cross-host handoff or KDS. Legacy cashier inbox remains read-only in the normal Android workflow.

## Evidence
461/461 desktop tests passed (433 regression + 28 new). See `docs/QA_RESULTS.json`, `docs/QA.log`, `docs/SHARED_QA.log`. Strict domain and syntax checks do not constitute full framework build. npm DNS EAI_AGAIN, ADB/Android SDK absent. All 186 PRD acceptance cases NOT_RUN. Next DEV 0.30 isolated KDS lab, while native and authority integration remain blockers before pilot.
