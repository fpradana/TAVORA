# Current status — 2026-12-24 (Antigravity cloud baseline audit)

Baseline: `fpradana/TAVORA`, branch `rc114-import`, commit `d6cd23fcb1787246df36ddc351266a026a881fda` (`d6cd23f`), tag `v0.1-beta-rc114`. Working audit branch: `chore/rc114-onboarding-audit`. `rc114/` remains **100% byte-identical** post-audit. Commercial gate: **HOLD**. Release authorized: **false**.

## Fresh cloud verification results (2026-12-24, Linux x64, Ubuntu 24.04.5, Node `v22.23.5`)
- **Manifest integrity (`FRESH_CLOUD_PASS`):**
  - `RC114_PACKAGE_MANIFEST.json`: 3,222/3,222 files PASS (SHA-256 `5ced9930...`)
  - `RC108_PACKAGE_MANIFEST.json`: 3,206/3,206 files PASS
  - `RC96_PACKAGE_MANIFEST.json`: 3,190/3,190 files PASS
  - `EA312_FILE_MANIFEST.json` (`rc114/app`): 2,840/2,840 files `MATCH` (SHA-256 `f8e9833f...`)
- **RC114 QA tooling & preflight (`FRESH_CLOUD_PASS`):**
  - `python3 -B -m unittest discover -s rc114/qa -p 'test_rc*.py'`: **56/56 PASS** (0.818s across 4 files; note prior doc reported 49/49 excluding `test_rc96_report.py`'s 7 tests).
  - `rc108_readiness.py preflight --browser`: **`PREFLIGHT_PASS`** (`package`, `node_sqlite`, disks, `pillow`, `chromium`, `firefox`, `webkit` all PASS).
  - `rc114_handoff.py --mode package --confirm-synthetic`: **`PACKAGE_CHECK_ONLY`** (`runner_state: PASS`, `DIAGNOSTIC_ONLY`, 3,222 files).
- **RC96 full automated suite (`NON_PASS` — 3 QA script defects exposed for first time!):**
  - Wrapper `rc114_handoff.py --mode full` hit VM 10-minute command timeout (`exit -1`) during browser stage; child `run_rc96.py` completed naturally (run `20261224-201639-5e4d56e5`):
  - `PACKAGE` PASS, `COPY` PASS, `SOURCE` PASS, `REPORT-VALIDATOR` PASS, `SOURCE-AFTER` PASS.
  - `EXTENDED`: **57/57 PASS** (79.58s). `HOST`: **3/3 PASS** (5.41s). `FULL`: **1,234/1,234 PASS** across 122 files (286.77s). Total `individual_tests_pass`: **1,294**.
  - Playwright 23 browser groups (144 entries): **20/23 groups PASS** (`135` PASS, `1` FAIL, `8` BLOCKED):
    - `BROWSER-RC42`: **BLOCKED** — `rc114/qa/rc42-browser.py:7` omits `beta: true` in `createUnifiedServer(lab, {workspace: true})`, so `QA.open()` -> `/beta` gets 404.
    - `BROWSER-RC48`: **BLOCKED** — identical missing `beta: true` bug in `rc114/qa/rc48-browser.py:7`.
    - `BROWSER-RC66`: **FAIL** — `DEL-UI-02-review-reject` timed out because `rc114/qa/rc66-browser.py:25` clicks `.last` (`Tolak review` card opener) instead of the `editor` form submit button (DOM order in `apps/owner-lab/app.js:340`).
  - `rc102_closeout.py --run ...`: exit `1` (`INVALID_EVIDENCE: run not PASS`, expected due to 3 non-pass browser groups).
  - `rc108_readiness.py export-run` + `verify-bundle`: exit `0` (`DIAGNOSTIC_ONLY`, 55 files, SHA-256 `05eea237...`).
- **Isolated framework / build / DB checks (outside `rc114/`, in `/tmp/tavora-qa-runs/framework-stage/app`):**
  - `npm install --no-audit --no-fund`: **PASS** (866 packages; warning: npm `12.2.2` `allowScripts` blocked `prisma@7.9.1`, `@prisma/engines@7.9.1`, `esbuild@0.28.2`).
  - `validate-source.cjs`: **PASS** (86 TS/TSX files). `db:generate`: **PASS** (Prisma `7.9.1`).
  - `typecheck:core`, `@tavora/api`, `@tavora/backoffice`: **PASS**.
  - `next build` (`@tavora/backoffice`, Next.js `16.5.3` Turbopack): **PASS**.
  - Docker PostgreSQL 16 + `db:migrate` (4 migrations) + `grant-runtime.sql` + `test-rls.sql` + `test-runtime-connection.sql` + `@tavora/api` (26 routes) + `api-smoke.mjs`: **ALL PASS**.
  - `expo export --platform android` (1,262 modules, 3.3 MB) & `--platform ios` (1,268 modules, 3.3 MB): **PASS** (warning: `@noble/hashes/crypto.js` not in `exports`).
  - **`typecheck -w @tavora/mobile`: `FRESH_CLOUD_FAIL` (exit `2`)** — 4 strict TS errors: `apps/mobile/app/(operations)/waiter.tsx` (lines 3 col 1210 & 1444) and `apps/mobile/src/unified-ui.tsx` (lines 30 & 74).
  - **`expo install --check`: `FRESH_CLOUD_FAIL` (exit `1`)** — 5 patch/minor drifts (`expo`, `react-native`, `expo-router`, `react-native-screens`, `@types/react`).
  - **`ea38-android-readiness.mjs --registry`: `BLOCKED` (exit `1`)** — VM has `/opt/android-sdk` (`android-34/35/36`, `build-tools 33.0.2/34.0.0/35.0.0`, `adb`), `registry` reachable; blocked by `LOCKFILE_MISSING`, `ANDROID_PLATFORM_37_MISSING`, `JDK_17_REQUIRED_FOR_QA` (VM has OpenJDK 21).
- **Live Antigravity `browser` UI check (`http://127.0.0.1:4310`):** `/beta` (`TAVORA | Beta 0.1 RC96`, responsive desktop/mobile, 1 minor console 404 `/favicon.ico`), `/customer` (14 items, 4 filters, 18 rendered images, 0 errors), `/owner` (4-field login form, 0 errors).

## Historical vs open acceptance status
- `HISTORICAL` (not re-certified): Migration ZIP SHA-256 `6dc9d104...` (139,597,984 bytes, 3,223 files); `EA312` 1,234/1,234; `FIX1` v41 7/7 + 1,384/1,384; prior `RC114` Linux full run was blocked by unavailable browsers.
- `NOT_RUN`: Windows Node 26 host acceptance, independent human UAT (`0/66`; 60 required local web), formal PRD acceptance (`0/186`), physical printer/LAN, Android APK / iOS IPA device QA, PostgreSQL operational parity, independent security/penetration review, accounting policy approval.

## Secret screening note
Migration screening recorded no production secrets, private keys, or live databases (keep repo private). This audit added zero credentials or raw DB artifacts to Git.
