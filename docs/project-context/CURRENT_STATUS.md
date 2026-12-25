# Current status — 2026-12-25 (post CP1–CP5 batch)

- **Baseline (preserved untouched):** `rc114-import`, commit `d6cd23fcb1787246df36ddc351266a026a881fda` (`d6cd23f`), tag `v0.1-beta-rc114` (`origin/main` untouched at `f7aa86e`).
- **Active working branch:** `work/cp1-cp5-batch` (branched from `chore/rc114-onboarding-audit` `37c96b8`; commits: `d030f64` CP1, `7b55f1c` CP2, plus CP3–CP5 consolidation commit).
- **Commercial gate:** `HOLD` · **Production:** `NO_GO` · **`release_authorized`: `false`**.

## Fresh cloud verification results (Linux x64, Ubuntu 24.04.5, Node `v22.23.5`)
- **CP1 — Browser QA & Favicon (`FRESH_CLOUD_PASS`, commit `d030f64`):** Fixed `rc42-browser.py:7` & `rc48-browser.py:7` (`beta: true`), `rc66-browser.py:25` (scoped submit click to `Form delivery`), and inline 16x16 PNG-in-ICO `GET /favicon.ico` in `apps/unified-lab/server.mjs`. Targeted Playwright: `RC42` 4/4, `RC48` 4/4, `RC66` 4/4, `/favicon.ico` HTTP 200 `image/x-icon` (104B, magic `00000100`), `/beta` 0 console/HTTP errors.
- **CP2 — Mobile Strict TS & Expo SDK 58 Alignment (`FRESH_CLOUD_PASS`, commit `7b55f1c`):** Fixed 4 strict TS errors in source first (`waiter.tsx` line 3, `unified-ui.tsx` lines 30 & 74) and confirmed `npm run typecheck` exit 0 before dependency edits. Aligned 5 Expo SDK 58 patch ranges (`expo ~58.1.5`, `react-native 0.88.2`, `expo-router ~58.1.2`, `react-native-screens ~4.31.0`, `@types/react ~19.3.0`) + `apps/backoffice` `@types/react(-dom) ~19.3.0`. Verified in isolated stage: `npm install` (806 pkgs; npm 12 `allowScripts` warning on `prisma`, `@prisma/engines`, `esbuild`), `validate-source` (86 files), `db:generate` (Prisma `7.9.1`), `typecheck` all workspaces exit 0, `next build` (`16.5.3`) exit 0, `expo install --check` exit 0 (`Dependencies are up to date`), `expo export` Android (1,265 modules, 3.3MB) & iOS (1,271 modules, 3.3MB) exit 0 (`@noble/hashes/crypto.js` transitive warning only), targeted mobile/native/offline Node tests **275/275 PASS**.
- **CP3 — Manifest Sync, Full Regression & PostgreSQL 16 (`FRESH_CLOUD_PASS`):**
  - Synchronized 5-step manifest DAG (`EA312` 2,840 `MATCH`, `RC96` 3,190 `MATCH`, `RC102` 3,197, `RC108` 3,206, `RC114` 3,222). Preserved `HIST_SOURCE` in `rc102_closeout.py`.
  - `test_rc*.py`: **56/56 PASS** (0.730s). `rc114_handoff.py --mode package`: **`PACKAGE_CHECK_ONLY`**.
  - `rc114_handoff.py --mode full` (via `nohup`): **`REVIEW_REQUIRED`** / **`FULL_RUN_ARTIFACTS_CONSISTENT`** (`runner_state: PASS`, `runner_exit: 0`, `summary_sha256: 1db10ce1...`): `PACKAGE`/`COPY`/`SOURCE`/`REPORT-VALIDATOR`/`SOURCE-AFTER` PASS, `EXTENDED` **57/57**, `HOST` **3/3**, `FULL` **1,234/1,234** (122 files; **1,294 total**), **Playwright 23/23 groups PASS (142/142 entries, 0 FAIL, 0 BLOCKED across Chromium, Firefox, WebKit)**.
  - `rc102_closeout.py`: `current_run.artifact_consistent: true`, `tests: 1294`, `browser_entries: 142`, `local_browser_complete: true`, `status: PENDING_EXTERNAL_QA` (exit `2`, expected on Linux vs Windows Node 26).
  - `rc108_readiness.py export-run` + `verify-bundle`: **`FULL_RUN_ARTIFACTS_CONSISTENT`** (55 files, SHA-256 `e88c263c...`).
  - Docker PostgreSQL 16 + 4 Prisma migrations + `grant-runtime.sql` + `test-rls.sql` + `test-runtime-connection.sql` + `@tavora/api` smoke (26 routes): **PASS** (`CP3_PG_ALL_PASS=1`).
- **CP4 — Android Cloud Build Validation (`PREFLIGHT_PASS`, Gradle `BLOCKED` by upstream `HTTP 429`):**
  - Installed `openjdk-17-jdk-headless` (`17.0.21`) and `platforms;android-37.0` (+ copy `platforms/android-37/android.jar`, 43MB).
  - Isolated lockfile bootstrapped for `offline` & `shared` (Lock SHA-256 `dc863f5797a4373190e9741006611f218f00170cdf95ea2a97044e7f2a4be5cb`).
  - `ea38-android-readiness.mjs --registry`: **`PREFLIGHT_PASS_NOT_BUILD`** (`exit 0`, **0 blockers** for both profiles).
  - `offline` (`id.tavora.offlineqa`, `allowBackup=false`, `usesCleartextTraffic=true`) & `shared` (`id.tavora.sharedqa`, `allowBackup=false`, `usesCleartextTraffic=true`): `npm ci` (569 pkgs), `expo install --check`, `tsc --noEmit`, `expo export --platform android` (1,265 modules, 3.3MB), and `expo prebuild --platform android --no-install` all **PASS**.
  - **`./gradlew :app:assembleRelease --no-daemon`: `BLOCKED`** (Gradle `9.4.1` downloaded cleanly, then failed at `node_modules/@react-native/gradle-plugin/settings.gradle.kts:16` resolving `foojay-resolver-convention:1.0.0` because **`https://repo.maven.apache.org/maven2/` returned `HTTP/2 429` IP rate limit** from the shared cloud egress; `plugins.gradle.org` and `dl.google.com` returned `HTTP 200`). `apk: NOT_BUILT`.

## Historical & still `NOT_RUN`
- `HISTORICAL`: Original `rc114-import` ZIP SHA-256 `6dc9d104...` (139,597,984 bytes), `EA312` 1,234/1,234, `FIX1` v41 1,384/1,384.
- `NOT_RUN`: Physical Android/iOS devices (`14 offline + 38 shared`), Windows Node 26 host acceptance, independent human UAT (`0/66`; 60 required local web), formal PRD acceptance (`0/186`), physical printers/LAN, PostgreSQL operational parity (beyond 11 RLS tables), independent security/pentest, accounting/tax/privacy approval.
