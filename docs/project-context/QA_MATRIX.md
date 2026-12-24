# QA matrix — runnable verification inventory

Always run Python scripts inside `rc114/` with `python3 -B` and place outputs in a **new external directory** outside `rc114/`. Latest fresh cloud run: **2026-12-24** (Ubuntu 24.04.5, Node `v22.23.5`).

| Layer | Command (cwd) | Scope | 2026-12-24 Result |
|---|---|---|---|
| Source manifest | `node rc114/app/scripts/ea312-package-integrity.mjs verify` (repo root) | 2,840 app source files | `FRESH_CLOUD_PASS` (`MATCH`) |
| RC96 package | `node rc114/qa/verify_rc96.mjs` (repo root) | 3,190 RC96 files | `FRESH_CLOUD_PASS` |
| RC114 manifest | `rc114_handoff.verify(ROOT)` (`python3 -B`) | 3,222 RC114 files | `FRESH_CLOUD_PASS` |
| QA unit tests | `python3 -B -m unittest discover -s rc114/qa -p 'test_rc*.py'` (repo root) | 56 tests (`rc96_report`: 7, `rc102`: 23, `rc108`: 12, `rc114`: 14) | `FRESH_CLOUD_PASS` (56/56) |
| Preflight + browsers | `python3 -B qa/rc108_readiness.py preflight --browser` (`rc114/`) | Node/SQLite, disk, Pillow, Chromium/Firefox/WebKit probes | `FRESH_CLOUD_PASS` (`PREFLIGHT_PASS`) |
| Handoff (package) | `python3 -B qa/rc114_handoff.py <new-dir> --mode package --confirm-synthetic` (`rc114/`) | Diagnostic package check only | `FRESH_CLOUD_PASS` (`PACKAGE_CHECK_ONLY`) |
| Handoff (full) | `python3 -B qa/rc114_handoff.py <new-dir> --mode full --concurrency 4 --confirm-synthetic` (`rc114/`) | Runs RC96 full suite + 23 browser groups (~17 min total; exceeds 10-min single-command cap) | Wrapper `TIMEOUT` (`-1`); child completed `NON_PASS` |
| RC96 `EXTENDED` | (inside `run_rc96.py`) | 10 suites (`rc90-extended-suites.json`), 57 tests | `FRESH_CLOUD_PASS` (57/57, 79.6s) |
| RC96 `HOST` | (inside `run_rc96.py`) | `rc96-host.test.mjs`, 3 host/backup tests | `FRESH_CLOUD_PASS` (3/3, 5.4s) |
| RC96 `REPORT-VALIDATOR` | (inside `run_rc96.py`) | `test_rc96_report.py`, 7 tests | `FRESH_CLOUD_PASS` |
| RC96 `FULL` | (inside `run_rc96.py`) | 122 registered test files (`beta-release-suites.json`), 1,234 tests | `FRESH_CLOUD_PASS` (1,234/1,234, 286.8s) |
| Playwright 23 groups | (inside `run_rc96.py` via `rc96-browser-plan.json`) | 23 groups, 144 entries (Chromium/Firefox/WebKit) | 20/23 `PASS` (`135` PASS, `1` FAIL `RC66`, `8` BLOCKED `RC42`/`RC48`) |
| Closeout audit | `python3 -B qa/rc102_closeout.py --run <runner-results>` (`rc114/`) | Verifies TAP, hashes, browser plans, Windows Node 26 flag | Exit `1` (`INVALID_EVIDENCE: run not PASS`) |
| Evidence export/verify | `python3 -B qa/rc108_readiness.py export-run` / `verify-bundle` | Allowlisted ZIP roundtrip (55 files) | `FRESH_CLOUD_PASS` (`DIAGNOSTIC_ONLY`) |
| TS syntax/imports | `node scripts/validate-source.cjs` (external copy) | 86 TS/TSX files | `FRESH_CLOUD_PASS` |
| Prisma generate | `npm run db:generate` (external copy) | Prisma Client `7.9.1` | `FRESH_CLOUD_PASS` |
| Typecheck core/API/web | `npm run typecheck:core`, `-w @tavora/api`, `-w @tavora/backoffice` | `tsc` strict | `FRESH_CLOUD_PASS` |
| Typecheck mobile | `npm run typecheck -w @tavora/mobile` (external copy) | `tsc --noEmit` | `FRESH_CLOUD_FAIL` (4 TS errors) |
| Backoffice build | `npm run build -w @tavora/backoffice` (external copy) | Next.js `16.5.3` Turbopack | `FRESH_CLOUD_PASS` |
| Expo dep check | `npx --no-install expo install --check` (`apps/mobile`, external copy) | Expected SDK 58 versions | `FRESH_CLOUD_FAIL` (5 drifts) |
| Expo JS exports | `expo export --platform android` & `ios` (external copy) | Metro HBC bundles | `FRESH_CLOUD_PASS` (1 warning) |
| Android readiness | `node scripts/ea38-android-readiness.mjs --registry` (external copy) | `offline` & `shared` APK gates | `BLOCKED` (lock, SDK 37, JDK 17) |
| Docker PG 16 + RLS + API | `compose.yaml` -> `db:migrate` -> `grant-runtime.sql` -> `test-rls.sql` -> `test-runtime-connection.sql` -> `api-smoke.mjs` | 4 migrations, 11 RLS tables, 26 NestJS routes | `FRESH_CLOUD_PASS` |
| Independent Pilot UAT | External copy of `rc114/release/PILOT_TESTER_COPY.csv` (`ea300-pilot-review.mjs`) | 66 scenarios (60 required local web) | `NOT_RUN` (0/66) |
| Formal PRD acceptance | `rc114/release/formal_acceptance_186.csv` | 186 exact PRD cases | `NOT_RUN` (0/186) |
| Hardware / Windows | Physical Windows Node 26, printers, LAN, Android/iOS devices | Real-world execution | `NOT_RUN` |

## Playwright non-pass root causes (first live execution 2026-12-24)
- `BROWSER-RC42` & `BROWSER-RC48` (`BLOCKED`): `rc114/qa/rc42-browser.py:7` and `rc48-browser.py:7` omit `beta: true` in `createUnifiedServer(lab, {workspace: true})`, so `QA.open()` navigating to `/beta` receives HTTP 404.
- `BROWSER-RC66` (`FAIL`): `rc114/qa/rc66-browser.py:25` uses `.last.click()` on `Tolak review`; in `apps/owner-lab/app.js:340`, the `editor` form precedes the list panel, so `.last` re-opens the form instead of submitting it.
