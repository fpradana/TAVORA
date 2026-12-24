# TAVORA DEV 0.10.5 — Android Integration Bridge (PARTIAL)
Synthetic local development only. Not production-ready.

This iteration removes Docker/PostgreSQL as a prerequisite for the first Android workflow smoke test by adding a separate loopback-only SQLite integration bridge. It does not replace the intended NestJS/PostgreSQL backend or change native transaction behavior. Source baseline DEV 0.10.4 retained.

## Fast path for Windows
- `RUN_DIAGNOSTICS.cmd` writes a sanitized report, `docs/ENV_DIAGNOSTICS.json`.
- `RUN_QA.cmd` runs 372 desktop tests, no npm dependency installation.
- `SETUP_ANDROID_LAB.cmd` installs workspace dependencies, checks Expo versions, typechecks mobile and exports Android JS. Internet is still required; no Docker/Prisma/Next build for this path.
- `RUN_INTEGRATION_LAB.cmd` starts the SQLite test API. Keep it running in a separate terminal. Open `demo-data/integration-lab/LOCAL_CREDENTIALS.json` locally; never send it to anyone.
- `RUN_ANDROID.cmd` (emulator) or `RUN_ANDROID_USB.cmd` (one authorized USB phone) builds and opens the actual Android development client, if SDK/dependencies are available. Follow the manual test workflow in `docs/NATIVE_BRIDGE_DEV_0105.md`.
- For the full NestJS/PostgreSQL path, see `docs/README_DEV_0104.md`. Do not run the two servers on the same port. Full API smoke refuses the SQLite bridge. No production auth/sync is claimed for the bridge.

## Evidence
372/372 desktop tests (359 regression + 13 new); actual CLI HTTP startup also checked. Strict domain and 42 TS/TSX syntax/import checks passed. Registry DNS still EAI_AGAIN, Docker/ADB/Android SDK unavailable. Full framework/native/Windows builds and PostgreSQL runtime unverified. All 186 product acceptance cases remain NOT_RUN. No APK or IPA delivered.

Important: never downgrade or delete local databases with pending transactions. No real customer data, credentials or payments. See KNOWN_ISSUES.md, MASTER_TODO.md, and docs/QA_RESULTS.json. Next milestone is actual Android execution, not new features.
