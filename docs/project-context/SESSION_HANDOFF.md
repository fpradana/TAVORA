# Session handoff

- **Date:** 2026-12-25
- **Baseline (untouched):** `rc114-import` / `v0.1-beta-rc114` at `d6cd23fcb1787246df36ddc351266a026a881fda` (`d6cd23f`); `main` at `f7aa86e`.
- **Working branch:** `work/cp1-cp5-batch` (from `chore/rc114-onboarding-audit` `37c96b8`).
  - `d030f64`: CP1 — fixed `rc42-browser.py:7`, `rc48-browser.py:7` (`beta: true`), `rc66-browser.py:25` (`Form delivery` scoped locator), inline PNG-in-ICO `/favicon.ico` in `apps/unified-lab/server.mjs`.
  - `7b55f1c`: CP2 — fixed 4 strict TS errors (`waiter.tsx`, `unified-ui.tsx`), aligned 5 Expo SDK 58 patches + `backoffice` `@types/react(-dom)`.
  - Consolidation commit (this update): CP3 manifest DAG sync + `HIST_SOURCE` preservation in `rc102_closeout.py` + `test_rc108_readiness.py` fixture + updated English context docs (`ARCHITECTURE`, `CURRENT_STATUS`, `QA_MATRIX`, `RELEASE_GATES`, `DECISIONS`, `NEXT_STEPS`, `SESSION_HANDOFF`).
- **Updated manifest SHA-256 chain (`work/cp1-cp5-batch`):**
  - `EA312`: `c954c704521a934be88d2001e0d72affe1b109b0765c29cf9c01a75b0ecc953e` (2,840 `MATCH`)
  - `RC96`: `758fa6ec2a860d79b85dd6173df5941d15c524439227acb4cfdacd9472d4e2d3` (3,190 `MATCH`)
  - `RC102`: `89c41db0a6c30f7a59685299b5a605cd454865442bee332411199c236eedba42` (3,197)
  - `RC108`: `6af2246cf8aa9355eb92917caadb2bb5c7eabf8f51afa3e43f0e62db734cba16` (3,206)
  - `RC114`: `63dc1b08842ed749025e5fadd7bb25b6c57a7de80e4ffee28d6b5c3312572519` (3,222)
- **Verified results:**
  - `test_rc*.py`: **56/56 PASS**; `rc114_handoff.py --mode package`: **`PACKAGE_CHECK_ONLY`**.
  - `rc114_handoff.py --mode full` (`nohup`): **`REVIEW_REQUIRED` / `FULL_RUN_ARTIFACTS_CONSISTENT`** (`runner_exit: 0`, `summary_sha256: 1db10ce1...`, `EXTENDED` **57/57**, `HOST` **3/3**, `FULL` **1,234/1,234**, **Playwright 23/23 groups / 142/142 entries PASS** across Chromium/Firefox/WebKit, `SOURCE-AFTER` PASS).
  - `rc102_closeout.py`: `current_run.artifact_consistent: true`, `PENDING_EXTERNAL_QA` (exit `2`).
  - `rc108_readiness.py export-run` + `verify-bundle`: **`FULL_RUN_ARTIFACTS_CONSISTENT`** (55 files, SHA-256 `e88c263c...`).
  - Isolated workspace: `typecheck` all workspaces PASS, `next build` `16.5.3` PASS, `expo install --check` PASS, `expo export` Android/iOS PASS, 275/275 native/offline Node tests PASS, Docker PG 16 + 4 migrations + RLS + runtime role + `@tavora/api` smoke (26 routes) PASS.
  - CP4 Android: JDK 17 + `platforms/android-37` installed; lockfile SHA-256 `dc863f57...`; `ea38-android-readiness.mjs --registry` **`PREFLIGHT_PASS_NOT_BUILD`** (0 blockers); both `offline` (`id.tavora.offlineqa`) and `shared` (`id.tavora.sharedqa`) passed `npm ci`, `expo install --check`, `typecheck`, `expo export`, and `expo prebuild`; **Gradle APK compile `BLOCKED` by external `repo.maven.apache.org/maven2/` `HTTP/2 429` IP rate limit**. No APK built or committed.
- **Still `NOT_RUN`:** Physical Android/iOS device QA (`14 offline + 38 shared`), Windows Node 26, independent human UAT (`0/66`), formal PRD (`0/186`), physical printers/LAN, PG operational parity, security/accounting approval. Commercial gate: **HOLD**.
- **Next action:** Review PR/merge plan for `work/cp1-cp5-batch` (keeping `rc114-import` immutable), optionally add a GitHub Actions CI workflow (to run Android Gradle APK builds off the rate-limited cloud egress and keep all checks automated), and proceed toward human UAT + PG parity blueprint.

## 2026-12-25 — Android native compile fix (`work/cp6-cp10-batch`)

- Cause: CI log for `7032ccd` shows the failing `clang++` command (`expo-modules-worklets`) has no `WORKLETS_STABLE_API_TARGET`; the `CXXFLAGS` export did not reach the AGP CMake build.
- Fix (CI only, `rc114/` unchanged): `.github/gradle/worklets-stable-api.init.gradle` adds `cppFlags` to `:expo-modules-core`, reading the value from the installed `react-native-worklets` `android/CMakeLists.txt` (0.15.0: `0.14.0`).
- Checked locally: CMake/Ninja/clang quoting with `StableApi.h`; init script with a stub Android plugin (Gradle 8.14.9).
- `NOT_RUN`: real Android APK build (Gradle 9.4.1, NDK 27.1). Pending GitHub Actions result. Local (non-CI) builds need the same init script (`--init-script`).

## 2026-12-25 — Phone-only QA backend
- Android build at `f4267e8` succeeded; owner reports Offline QA APK installed and launched on a Samsung device.
- Added `tools/phone-qa/start.sh` and `PHONE_QA.md` (backend runs on the phone via Termux; no APK or `rc114/` change).
- Next: owner runs `PHONE_QA.md` on the device and reports results.

## 2026-12-25 — Standalone QA APK
- Added third profile `standaloneqa`: on-device authority (`standalone-qa.ts`, `standalone-core.ts`), fixture exported from the real lab server (`tools/standalone-fixture/gen.mjs`), screen `app/qa.tsx`. Offline/Shared profiles kept.
- `rc114-import` / tag untouched. On this branch `rc114/app` changed, so the manifest chain was re-synced: EA312 `e995f3eb…`, RC96 `8bbc8adc…`, RC102 `e4a77d38…`, RC108 `10819c8e…`, RC114 `7f6b8e4e…`.
- Local: `npm test` 1015/1015, `tests/standalone-qa.test.mjs` 3/3, mobile `tsc`, `expo export`, prebuild manifest (`allowBackup=false`), Python QA 56/56, EA312/RC96 integrity, RC114 package check. Full runner and Playwright: NOT_RUN.
- Next: check CI APK build; owner device QA per `PHONE_QA.md`.
