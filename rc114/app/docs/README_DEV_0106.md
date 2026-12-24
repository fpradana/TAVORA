# TAVORA DEV 0.10.6 — Isolated Android Build Path (PARTIAL)
Synthetic local development only. No production data or payments.

## First Android run (Windows)
1. Install Node 22.x >=22.13 and Android Studio/SDK/JDK; run `RUN_DIAGNOSTICS.cmd`.
2. Run `SETUP_ANDROID_ISOLATED.cmd`. It stages the same canonical mobile code and four shared packages into `.native-lab/mobile`, then resolves only this workspace, checks Expo compatibility, typechecks and exports an Android JS bundle. Internet is required. No Docker, PostgreSQL, Prisma or Next.js install in this path.
3. Run `RUN_INTEGRATION_LAB.cmd` in a second terminal; keep it open. Read `demo-data/integration-lab/LOCAL_CREDENTIALS.json` locally; never share the credentials.
4. Start one emulator or connect one authorized USB device. Use `RUN_ANDROID_ISOLATED.cmd emulator` or `RUN_ANDROID_ISOLATED.cmd usb`. The preflight checks ADB selection and the lab API; USB mode sets ADB reverse for port 4300 and Metro 8081. The command requests an Expo development build, not a release APK.
5. Execute the manual workflow in `docs/NATIVE_BRIDGE_DEV_0105.md` and record results against `docs/NATIVE_GATE_DEV_0104.md`. Only use synthetic data. Do not clear existing app data or downgrade an active database.

If setup fails, retain the failing step and sanitized error text. Share `docs/ENV_DIAGNOSTICS.json`, not .env, credentials, databases, or unreviewed npm/ADB logs. The isolated stage is generated, not a second canonical source: changes must be made to the canonical root and a new stage prepared. Keep successful lockfiles, and preserve existing staging directory instead of deleting it blindly. See `docs/NATIVE_STAGE_DEV_0106.md` for details. Full backend setup remains in `docs/README_DEV_0104.md`.

## Evidence
392/392 desktop tests passed (372 regression + 20 new staging/preflight tests); see actual result in `docs/QA_RESULTS.json`. Strict domain and syntax checks are independent of framework build. npm DNS EAI_AGAIN; native install, JS bundle export, APK/IPA, PostgreSQL and Windows runtime not verified. All 186 product acceptance cases remain NOT_RUN. Next gate is actual Android execution before DEV 0.20.
