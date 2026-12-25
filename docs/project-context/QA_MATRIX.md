# QA matrix — runnable verification inventory

Always run Python scripts inside `rc114/` with `python3 -B` and place outputs in a **new external directory** outside `rc114/`. Latest full cloud verification: **2026-12-24/25** (`work/cp1-cp5-batch`, Ubuntu 24.04.5, Node `v22.23.5`).

| Layer | Command (cwd) | Scope | Result (`work/cp1-cp5-batch`) |
|---|---|---|---|
| Source manifest | `node rc114/app/scripts/ea312-package-integrity.mjs verify` (repo root) | 2,840 app source files | `FRESH_CLOUD_PASS` (`MATCH`, `c954c704...`) |
| RC96 package | `node rc114/qa/verify_rc96.mjs` (repo root) | 3,190 RC96 files | `FRESH_CLOUD_PASS` (`758fa6ec...`) |
| QA unit tests | `python3 -B -m unittest discover -s rc114/qa -p 'test_rc*.py'` (repo root) | 56 tests (4 files) | `FRESH_CLOUD_PASS` (56/56, 0.73s) |
| Preflight + browsers | `python3 -B qa/rc108_readiness.py preflight --browser` (`rc114/`) | Node/SQLite, disk, Pillow, Chromium/Firefox/WebKit | `FRESH_CLOUD_PASS` (`PREFLIGHT_PASS`) |
| Handoff (package) | `python3 -B qa/rc114_handoff.py <new-dir> --mode package --confirm-synthetic` | Diagnostic package check | `FRESH_CLOUD_PASS` (`PACKAGE_CHECK_ONLY`) |
| Handoff (full) | `nohup python3 -B qa/rc114_handoff.py <new-dir> --mode full --concurrency 4 --confirm-synthetic` | RC96 full + 23 browser groups (~18 min; run via `nohup`) | `FRESH_CLOUD_PASS` (`REVIEW_REQUIRED`, `FULL_RUN_ARTIFACTS_CONSISTENT`) |
| `EXTENDED` / `HOST` / `REPORT-VALIDATOR` | (inside `run_rc96.py`) | 10 RC90 suites (57) + host (3) + validator (7) | `FRESH_CLOUD_PASS` (57/57, 3/3, PASS) |
| `FULL` | (inside `run_rc96.py`) | 122 registered test files (`beta-release-suites.json`) | `FRESH_CLOUD_PASS` (1,234/1,234; 1,294 total) |
| Playwright 23 groups | (inside `run_rc96.py` via `rc96-browser-plan.json`) | 23 groups, 142 entries (Chromium/Firefox/WebKit) | `FRESH_CLOUD_PASS` (**23/23, 142/142, 0 FAIL, 0 BLOCKED**) |
| Closeout audit | `python3 -B qa/rc102_closeout.py --run <runner-results>` | Validates TAP, hashes, browser coverage | `artifact_consistent: true`, `PENDING_EXTERNAL_QA` (exit `2`) |
| Evidence export/verify | `python3 -B qa/rc108_readiness.py export-run` / `verify-bundle` | Allowlisted ZIP roundtrip (55 files) | `FRESH_CLOUD_PASS` (`FULL_RUN_ARTIFACTS_CONSISTENT`) |
| Targeted mobile/native | `node --experimental-strip-types --test tests/native-*.test.mjs ...` (`rc114/app`) | Native, offline, draft, polling, Android gate tests | `FRESH_CLOUD_PASS` (275/275) |
| Favicon & `/beta` | Direct Chromium check on `startBeta` | `/favicon.ico` + `/beta` console/HTTP | `FRESH_CLOUD_PASS` (`200 image/x-icon`, 0 errors) |
| TS syntax & Prisma | `validate-source.cjs` + `npm run db:generate` (external copy) | 86 TS/TSX, Prisma `7.9.1` | `FRESH_CLOUD_PASS` |
| Typecheck (all) | `npm run typecheck` (external copy) | `core`, `@tavora/mobile`, `@tavora/api`, `@tavora/backoffice` | `FRESH_CLOUD_PASS` (exit `0`) |
| Backoffice build | `npm run build -w @tavora/backoffice` (external copy) | Next.js `16.5.3` Turbopack | `FRESH_CLOUD_PASS` |
| Expo check & exports | `expo install --check` + `expo export` android/ios (from `apps/mobile`) | Aligned SDK 58 + HBC bundles | `FRESH_CLOUD_PASS` (`up to date`; 1 `@noble/hashes` warning) |
| Docker PG 16 + RLS + API | `compose.yaml` -> `db:migrate` -> `grant-runtime` -> `test-rls` -> `test-runtime-connection` -> `api-smoke` | 4 migrations, 11 RLS tables, 26 NestJS routes | `FRESH_CLOUD_PASS` |
| Android readiness | `ea38-android-readiness.mjs --registry` (external copy, JDK 17 + SDK 37 + locks) | `offline` & `shared` | `FRESH_CLOUD_PASS` (`PREFLIGHT_PASS_NOT_BUILD`, 0 blockers) |
| Android prebuild (`offline`/`shared`) | `npm ci`, `expo install --check`, `typecheck`, `expo export`, `expo prebuild` | `id.tavora.offlineqa` & `id.tavora.sharedqa` | `FRESH_CLOUD_PASS` |
| Android Gradle APK | `./gradlew :app:assembleRelease --no-daemon` | Signed QA APKs | `BLOCKED` (Maven Central `HTTP/2 429` IP rate limit) |
| Physical Android/iOS | `install`, `capture`, 14 offline + 38 shared scenarios | Real device runtime | `NOT_RUN` |
| Windows / UAT / Formal | Windows Node 26, `PILOT_TESTER_COPY.csv`, `formal_acceptance_186.csv` | External acceptance | `NOT_RUN` (`0/66`, `0/186`) |

## Operational notes
- Run `expo install --check` from `apps/mobile` (running from the mobile-stage root checks root `typescript@5.9.3` and suggests major `~6.0.3`).
- `scripts/android-acceptance.mjs:30` checks `platforms/android-37/android.jar`, while `sdkmanager` installs `platforms;android-37.0` into `platforms/android-37.0/`.
