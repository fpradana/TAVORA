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
- `OBSERVED_PHYSICAL_DEVICE_SMOKE` (2026-12-25, Samsung Android, `id.tavora.standaloneqa`, synthetic data only — not full acceptance): Standalone activation, cashier shift open (Rp1.000.000.000), Nasi Goreng + Es Teh = Rp57.750, cash Rp100.000 -> change Rp42.250, `OPEN` -> `PAID`, airplane-mode access, Manager/Owner consistency, local shift close (expected/actual Rp1.000.057.750, variance Rp0). Reboot persistence, sync, security acceptance, and multi-device LAN/printer workflows remain `NOT_RUN`.
- `CP11–CP15 ALPHA` (`work/cp11-cp15-alpha`, `FRESH_CLOUD_PASS` locally): Full 6-role standalone restaurant simulation, multi-shift cycles, RBAC/idempotency/financial parity.
- `CP16–CP20 VISUAL PARITY` (`work/cp16-cp20-visual-parity`, `OWNER_REPORTED_PASS` 16/16 scoped manual physical Samsung QA incl. airplane mode, Wi-Fi off, force stop, restart — see `CP21_CP25_REMEDIATION_MATRIX.md`).
- `CP21–CP25 REMEDIATION & HARDENING` (`work/cp21-cp25-remediation-hardening`, `PASS` locally; parallel Android APK CI triggered): Fixed confirmed KDS item-completion gate (`KITCHEN_ITEMS_INCOMPLETE`) & non-resetting persisted timer, per-role `StatusBar`, non-clipping tabs, `CurrencyInput`, `ConfirmDialog`, final receipt label (`Total Pembayaran`), Gross Receipts vs Product Sales/Service/PBJT-PB1 semantics, customer session isolation (`CUSTOMER_SESSION_MISMATCH`), SQLite closed-shift & payment immutability triggers, and non-destructive CP20→CP25 DB migration. Verified locally: **20/20** hardening/migration/2-tx fixture tests `PASS`, **47/47** mobile/native regression `PASS`, strict `tsc --noEmit` `PASS`, `expo export` Android `PASS` (0 production leaks), **56/56** `test_rc*.py` `PASS`, manifests synced (`RC114` `df2212c8…`, 3,250 files). Emulator visual QA: **`NOT_RUN`**.
- `NOT_RUN`: Live Android emulator multi-viewport screenshot QA, physical Samsung QA of CP25 APK & in-place CP20→CP25 upgrade, Windows Node 26 host acceptance, independent human UAT (`0/66`; 60 required local web), formal PRD acceptance (`0/186`), physical printers/LAN, PostgreSQL operational parity (beyond 11 RLS tables), independent security/pentest, accounting/tax/privacy approval.


## CP35.1 corrective checkpoint — 2026-12-26

- Branch `work/cp35.1-corrective`, synchronized from WIP `b06456b39fa9b70ee395a8b6f7e82958eda6d99a`. Active customer session/table bindings, assistance deduplication, stale approval snapshots and command payload fingerprints finalized.
- Fresh local Windows results: **26/26 targeted Node tests**, **56/56 Python QA**, mobile strict TypeScript **PASS** (isolated dependency stage), EA312/RC114 manifest integrity **PASS**, RC114 `PACKAGE_CHECK_ONLY`. Local Node v26.14.0; framework Node 22 engine warning recorded. See SESSION_HANDOFF.md for exact manifest hashes and coverage.
- Legacy commands lacking a fingerprint reject replay. Older pending approvals lacking a snapshot require rejection and a fresh approval. Existing financial and audit history is preserved.
- CI core/Android requested on push. CI outcome, APK, physical device upgrade/functional QA, emulator visual QA, independent UAT and formal acceptance remain unverified. No full local regression or APK build performed for this checkpoint. Commercial **HOLD**, Production **NO_GO**.


## CP36–CP38 web–mobile design parity & a11y hardening — 2026-12-26

- **Branch:** `work/cp36-cp40-ui-sync` (base WIP `467b7a72bceb5f2bd017c96e69838a588117b817` preserved intact, including all 5 ChatGPT WIP commits: `f799bd3`, `938f6dc`, `4fc3f94`, `cf2f9b3`, `467b7a7`).
- **Scope:** Parity matrix (`docs/project-context/CP36_CP38_PARITY_MATRIX.md`), native `SearchIcon` replacing `⌕` glyphs (`design-system.tsx`), Customer/Cashier/Waiter/Kitchen 44–48 dp touch targets & `accessibilityLabel`/`accessibilityState`, refined top-down `TableGraphic`, Manager explicit `Kedaluwarsa` stale-approval badge, Owner narrow-width KPI wrap & accessible shift chart label. No financial, schema, session-security, approval-policy, or idempotency logic modified.
- **Verified locally (`PASS`):** Targeted Node regression (`cp8`, `standalone-qa`, `cp11-cp15`, `cp21-cp25`, `cp26-cp30`, `cp31-cp35`) **37/37 PASS** (`4.68s`).
- **`NOT_RUN`:** Mobile `tsc --noEmit` (no `node_modules` installed locally in `rc114/app`), `expo export`, emulator/browser screenshots at 320–1024 dp, physical device QA, CI runs. Commercial **HOLD**, Production **NO_GO**.

## CP39–CP40 shared authority regression — 2026-12-26

- Fresh local Windows QA on base `079af86ee8a08e5e266572f961fb5623f802619a`: eight requested suites **90/90 PASS**; additional native/financial/offline run **92/92 PASS** (164 distinct tests). New in-flight session change regression proves real HTTP commit and SQLite exact replay leave one request. No runtime defects demonstrated. Mobile strict TypeScript **PASS** in isolated dependency stage.
- EA312 through RC114 five manifests **MATCH**; RC114 handoff **PACKAGE_CHECK_ONLY**, runner PASS, exit 0, diagnostic only. See CP39_SYNC_FOUNDATION.md for acceptance mapping and SESSION_HANDOFF.md for hashes.
- CP37 premium visual parity and CP38 physical responsive acceptance remain partial. CP40 CI requested, APK and physical/LAN/printer acceptance NOT_RUN for this checkpoint. Commercial **HOLD**, Production **NO_GO**.

## CP41–CP50 engineering verification — 2026-12-28

- Base `5605daec6cfdf52a3be65e12180415049d1c083f`. Fresh Windows regression: 1,235/1,235 registered Node, 60/60 extended/host, 37/37 root, 56/56 Python PASS. Four initial image failures resolved via external Pillow environment; full rerun passed. EA312/RC114 package handoff PASS. No runtime or test edits.
- Current GitHub CI 52275410016 four core jobs SUCCESS; full Playwright dispatched and pending at inspection. CP40 CI 51970019998 seven jobs SUCCESS, 3 APKs downloaded, all nine artifact checksums verified; physical/emulator upgrade unverified.
- Android dependency audit exit 1 (3 moderate, Expo/fingerprint/minimatch). Owner approval required for compatible dependency changes. All 67 requirements and 186 cases mapped in CP49_REQUIREMENT_EVIDENCE.csv; 0/186 formal and 0/66 independent accepted. See CP41_CP50_EXECUTION.md for evidence/checkpoint blockers and rollback plan.
- CP37/CP38 remain PARTIAL. Commercial HOLD, Production NO_GO.

### CP46/CP50 approved dependency and QA gate follow-up

- Owner-approved scoped `@expo/fingerprint` minimatch 11.0.10 override preserves Expo 58.1.5. Android candidate and fresh stage lock audits zero findings. Local typecheck/Expo alignment/fingerprint/Android export PASS; 5,220 matcher comparisons PASS. Outside vendor semver; new CI and APK acceptance pending. Stale imported lock rejected.
- Browser run 52275410016 FRESH_CLOUD_FAIL, core 4/4 success. Current count and source inventory validator mismatch corrected; historical evidence preserved. Sanitized diagnostics now export even on non-pass. Targeted 43/43, full Node 1,236/1,236, Python 56/56 PASS; five regenerated manifests MATCH. Commercial HOLD / Production NO_GO.

### CP43/CP46 approved Prisma override follow-up

- Full framework dependency audit initially found four high entries on effect/mysql2/Prisma; approved scoped effect 3.22.1 and mysql2 3.27.0 override reduces audit to zero findings. Prisma 7.10.1 retained. Node 22 validate/generate/API strict TS/read-only schema diff PASS. Mobile marker unchanged, targeted 43/43 and Python 56/56 PASS, five manifests MATCH. New core CI required for exact source. Physical and production gates remain open.

### Final CP41–CP50 verified delivery

- Run 52278206305 at `b502cf40b6a980aa1a7633f8c8275300507b7dcb`: all 8 jobs SUCCESS. Independently verified RC108 bundle FULL_RUN_ARTIFACTS_CONSISTENT (1,296 tests, 23/23 browser groups, 142/142 entries, 55 files) and three signed QA APK reports, artifact checksums and source marker. Actual artifact lock audit zero findings, install NOT_RUN.
- Run 52279826967 at `a45435c0df4fc1b01588d72758522edf63d38b28`: all 4 core jobs SUCCESS. Latest marker byte-identical to prior Android builds. Targeted actual Chrome visual 7/7 PASS (320–1440 px); CP48 2,000-row benchmark PASS. Android physical/upgrade, CP37/CP38 native visual parity, LAN/printer, independent security/accounting and UAT/PRD remain open. See CP41_CP50_EXECUTION.md for exact evidence and artifact identifiers. Commercial HOLD / Production NO_GO.

## V1 Iteration 2 — separate Local Hub identity foundation

- New dedicated `apps/production-local-hub` package on `work/v1-iteration-02-local-hub`, based exactly on `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`; planning authority `012b390391275f7a2c7ee66649c2aa91b91ccc31`. RC114 package and shared auth implementation unchanged. Existing CP41–50 evidence remains historical for the immutable baseline.
- **IMPLEMENTED / FRESH_LOCAL_PASS:** owner bootstrap with expiring one-time token, explicit identity scope, secure local directory/profile/lock, scoped sessions and online device proof, staff/device revocation, audited denials, request limits, loopback-only bind. Node v22.24.0 **21/21 new tests, 107/107 targeted existing tests**, syntax and CheckJS PASS. No demo provisioning, operational routes, signing keys or LAN listener. CI NOT_RUN.
- **PARTIAL / NOT_RUN:** AUTH-001..003, ORG-001/002/004/006, HUB-001, AUD-001 foundation only. Operational APIs, secure LAN/TLS/discovery, physical Android/host, credentials recovery/rotation, encrypted backups, UAT/PRD and independent security/accounting/privacy acceptance still open. Runbook and detailed evidence: `docs/product/runbooks/LOCAL_HUB_IDENTITY_FOUNDATION.md`, `docs/product/iterations/ITERATION_02_IMPLEMENTATION.md`. Commercial HOLD, Production NO_GO.

## V1 Iterations 2.1 and 3 — ACL correction and configuration foundation

- CI 52336846407 at `27dfcf9` was Linux SUCCESS / Windows regression 0/21. Original generic parent ACL error hid exact remote predicate; owner mismatch is reproducible in the predicate model, and fixture/runtime-created ownership corrected while preserving strict current SID/DACL. Phase A `0fc1bc96333ee0da148df1f6bb66de003d2640c9` fresh local Windows Node 22 22/22 PASS; precise diagnostics, remote rerun pending.
- Iteration 3 adds schema-v2 additive migration, scoped versioned outlet metadata, immutable catalog revisions and integer IDR quotes, effective-dated immutable tax/service drafts. Financial approval remains an explicit fail-closed gate; no fabricated approval or rates. Full hub **29/29 PASS**, core catalog **43/43 PASS**, syntax/CheckJS PASS (72 distinct local tests). RC114 and dependencies unchanged; no APK/browser/full RC114 run. Dedicated Windows/Linux CI requested by push; no CI polling.
- ORG-001..003/CAT-001..006/AUD-001 partial automated evidence; formal PRD/UAT, approved activation/calculation policy and actual operational domain, TLS/physical/independent review still open. Commercial HOLD, Production NO_GO.


## Mega-Sprint 1 — Production Core Completion (`work/v1-iteration-02-local-hub`, 2026-12-29)

- **Execution A (Windows ACL):** Closed elevated-runner ownership gaps (`store.mjs` sidecar ownership claim in close/finally paths + Node >= 22.13 check; `tests/hub.test.mjs` fixture ownership helper). Zero relaxation of owner/DACL/principal/foreign-file rejection.
- **Execution B (`financial.mjs`):** Deterministic BigInt integer-IDR calculation engine (`HALF_UP`/`HALF_EVEN`/`FLOOR`/`CEIL`, `PER_LINE`/`ORDER_TOTAL`, inclusive/exclusive tax, `TAX_AFTER_SERVICE`/`TAX_BEFORE_SERVICE`, zero-drift proportional discount allocation, overflow guard) + role-separated approval & fail-closed activation (`allowSyntheticPolicyActivation = false` in production).
- **Execution C & D (`operations.mjs`):** Additive schema v3, durable SHA-256 idempotency (`hub_idempotency`), tables, dine-in/takeaway orders with catalog & financial policy snapshots, hold/recall, station-split KDS tickets with `KITCHEN_ITEMS_INCOMPLETE` guard, discount/void/refund approvals with anti-self-approval + `STALE_APPROVAL_SNAPSHOT`, split/merge, shifts, cash movements, handover, split-tender payment settlement (`CASH`/`MANUAL_CARD`/`MANUAL_QRIS`), immutable receipts, controlled refunds, closed-shift immutability triggers.
- **Execution E (`inventory.mjs`):** Ingredients, item/modifier recipes, append-only stock movements (`OPENING`/`SALE_DEDUCTION`/`REFUND_REVERSAL`/`WASTE`/`STOCK_COUNT_ADJUSTMENT`/`REVERSAL`), and authoritative Manager/Owner reports (`sales`, `payments`, `shifts`, `cash-reconciliation`, `inventory`, `audit`).
- **Frozen RC114 baseline:** Untouched (`git diff --exit-code HEAD -- rc114` clean). Commercial **HOLD**, Production **NO_GO**.


## Mega-Sprint 2 — Product Integration & Resilience (`work/v1-iteration-02-local-hub`, 2026-12-29)

- **Mega-Sprint 1 CI (`52528989976`):** `local-hub (windows-latest)` completed **SUCCESS** (Node 22).
- **Execution A (Contract Closure):** Added `GET /orders`, `GET /shifts`, `GET /approvals`, `GET /receipts`, `GET /receipts/:orderId`, `GET /catalog/versions`, and `?fromMs=`/`?toMs=` report filters.
- **Execution B (`apps/production-web/`):** Loopback BFF (`server.mjs`) + RC114-styled UI (`index.html`, `style.css`, `app.js`) bound 100% live to Production Local Hub (zero `localStorage` business DB, explicit loading/empty/error/unauthorized/disconnected states).
- **Execution C (`apps/production-mobile-adapter/`):** Production React Native adapter (`index.mjs`) enforcing `assertProductionBuild` (blocks `EXPO_PUBLIC_STANDALONE_QA` / `TAVORA_QA_AUTO_CASH`), persistent `credentialStore`, role-scoped endpoint guards, integer IDR formatting.
- **Execution D (`lan.mjs`, `client.mjs`, `server.mjs`):** TLS 1.3 LAN listener (`https.createServer`, plaintext LAN still blocked), SHA-256 certificate pinning + `TLS_PIN_MISMATCH` rejection, single-use expiring pairing codes (`POST /pairing/issue`, `POST /pairing/claim`), atomic device replacement (`POST /devices/:id/replace`), safe retry only on GET or durable `commandId`.
- **Execution E (`printing.mjs`):** Durable `hub_printers` & `hub_print_jobs` queues, `commandId` deduplication, `DELIVERED`/`UNCERTAIN`/`FAILED` states, authorized `REPRINT`, `CASH_DRAWER` control, simulated printer adapter (physical printers `NOT_RUN`).
- **Execution F (`backup.mjs`):** Consistent `VACUUM INTO` snapshot, AES-256-GCM + scrypt encryption with AAD manifest integrity, preflight wrong-key/tamper rejection (`BACKUP_AUTH_FAILED`), isolated empty-directory restore with SQLite integrity & count reconciliation.
- **Frozen RC114 baseline:** Untouched (`git diff --exit-code HEAD -- rc114` clean). Commercial **HOLD**, Production **NO_GO**.


## Mega-Sprint 3 — Final Product Completion & Release Candidate (`work/v1-iteration-02-local-hub`, 2026-12-29)

- **Mega-Sprint 2 CI (`52531273588`):** `local-hub (windows-latest)` & `local-hub (ubuntu-latest)` both **SUCCESS** on Node 22.
- **Execution A (Security Audit Remediation):** Fixed XSS escaping (`esc()`) in `apps/production-web/app.js`; replaced shared mutable client with per-request `createHubClient` + strict CSP, `X-Frame-Options: DENY`, Host & CSRF Origin guards in `apps/production-web/server.mjs`; hardened `financial.mjs` so `NODE_ENV=production` rejects `SYNTHETIC_TEST_ONLY` even if flag passed; extended `run.mjs` CLI with `backup`, `restore-preflight`, `restore`, `diagnose`, and TLS env support.
- **Execution B (`apps/production-web/`):** Complete interactive multi-role POS web UI (Onboarding/Login, Outlet/Catalog/Financial/Pairing, Tables & Orders, KDS, Cashier/Shift/Receipts, Approvals/Inventory/Reports/Audit). Real Playwright Chromium E2E **PASS** across `360x800`, `768x1024`, `1280x800` (0 overflow, `min_button_px >= 44`, 0 console errors).
- **Execution D, F & G:** Portable package builder (`scripts/package-portable-hub.mjs` — `PORTABLE_ONLY_NO_MSI`, SHA-256 manifest, zero embedded secrets), canonical 67-requirement / 186-case release gate matrix (`docs/project-context/RELEASE_GATE_MATRIX_V1.md`), updated `.github/workflows/local-hub.yml` covering all production apps.
- **Frozen RC114 baseline:** Untouched (`git diff --exit-code HEAD -- rc114` clean). Commercial **HOLD**, Production **NO_GO**.


## Final Engineering Closure (`work/v1-iteration-02-local-hub`, 2026-12-29)

- **Priority 1 (`apps/production-mobile/`):** Built actual Expo SDK 58 React Native production app (`id.tavora.pos` vs QA `id.tavora.pos.qa`) with pure RN `fetch` transport (zero Node-only imports), `expo-secure-store` device credentials, Android `network_security_config.xml` native TLS pin-set config plugin (`plugins/with-native-tls-pinning.cjs`), and production guards rejecting QA flags / cleartext URLs (`3/3` unit tests PASS).
- **Priority 2 (`apps/production-web/`):** Full Playwright Chromium E2E **PASS** (Bootstrap → Login → Shift Open → Create Order → Send Kitchen → KDS Complete → Serve → Request Bill → Pay → Receipt `RCP-00001` → Close Shift → Owner Report `Rp38.500`), 0 console errors, screenshots captured at `1280x800`, `768x1024`, `360x800`.
- **Priority 3 (`scripts/build-windows-installer.mjs`):** Built real unsigned Windows self-extracting installer (`TAVORA-LocalHub-Setup-Unsigned.exe`, `262,144 B`, `iexpress.exe` + PowerShell private-ACL `install.ps1`) and verified clean install + non-destructive upgrade preserving `hub.sqlite` byte-for-byte. Code signing remains an external release blocker.
- **Priority 5 (`.github/workflows/production-release.yml`):** Configured CI to build & upload `tavora-windows-installer-unsigned`, `tavora-portable-local-hub`, `tavora-android-production-apk`, and `tavora-android-qa-apk` with SHA-256 checksums.
- **Frozen RC114 baseline:** Untouched (`git diff --exit-code HEAD -- rc114` clean). Commercial **HOLD**, Production **NO_GO**.


## V1 Mandatory Product Restoration & Physical QA Remediation — 2026-12-29

- **Branch:** `work/v1-iteration-02-local-hub` (base `8357d7a928eed40da0825a8d23a3a636d6ffdd04`; frozen `rc114/` byte-identical, `git diff --exit-code HEAD -- rc114` exit `0`).
- **P0 Installer ACL Fix & One-Click Launcher (`PASS` on real `%LOCALAPPDATA%`):**
  - `scripts/build-windows-installer.mjs` & `scripts/package-portable-hub.mjs`: Replaced inherited `%LOCALAPPDATA%\TAVORA-LocalHub-Data` with a dedicated protected sibling private parent (`%LOCALAPPDATA%\TAVORA-LocalHub-Private`, owner = current user, `SetAccessRuleProtection($true, $false)`, FullControl only for current user + SYSTEM + Administrators; `%LOCALAPPDATA%` untouched) and nested database path `TAVORA-LocalHub-Private\Data` (outside install/repo root).
  - `apps/production-web/launch.mjs` + `TAVORA-POS.cmd` + Start Menu/Desktop shortcuts: One-click startup with first-run auto-init (in-memory bootstrap token only), health check, browser launch, controlled shutdown, and non-secret outlet scope persistence (`web-scope.json` in protected parent). Verified clean install, guided onboarding, restart, and non-destructive upgrade on Windows without PowerShell steps.
- **Restored RC114 Production Web UI & Guided Onboarding (`PASS`, 0 console/page errors, 0 overflow):**
  - `apps/production-web/{server.mjs,index.html,style.css,app.js}`: Restored original RC114 visual identity (editorial split onboarding/login without plaintext tokens or UUIDs, auto-login to `#203D35` Owner Business Dashboard, dark `#202829` sidebar, Dapur by TAVORA `#233D32` hero + `.webp` food photography from `rc114/app/apps/unified-lab/menu-images/`, EA11 Denah Meja visual floor plan, EA15 dark `#182325` two-lane KDS, Cashier shift/payment/receipt, Menu & Harga CRUD, Back Office approvals/inventory/staff). Strict `style-src 'self'` CSP preserved with zero inline styles.
  - Verified live Playwright Chromium E2E (onboarding → financial draft → Back Office staff/inventory → 5 menu items → 4 tables → photo catalog & cart → Denah Meja → KDS multi-station KITCHEN+BAR → Serve → Bill → Cashier shift open/payment/immutable receipt `RCP-00001` → Owner Dashboard reconciled `Rp57.750` / `1 TRANSAKSI LUNAS`), 0 console errors, 0 page errors, 0 horizontal overflow across `1280x800`, `768x1024`, and `360x800`.
- **Restored RC114 Production Native Mobile (`PASS` unit/config/transport checks):**
  - `apps/production-mobile/{assets/menu/*,src/tokens.ts,src/menu-assets.ts,src/components.tsx,src/workspaces.tsx,app/index.tsx}`: Restored all 6 role workspaces (Customer Dapur catalog, Waiter Denah Meja `TableGraphic`, Kitchen two-lane KDS, Cashier shift/formatted `CurrencyInput`, Manager/Owner financial breakdown & approvals) wired to pure RN `src/transport.ts` + `expo-secure-store` (zero Node imports, zero QA role switcher/auto-cash in production).
- **Distinct Automated Test Results (Windows Node `v26.14.0`):**
  - Local Hub consolidated suite (`hub`, `core`, `sprint2`, `sprint3`): **38/38 PASS**.
  - Production Mobile unit/config/transport suite (`mobile.test.mjs`): **3/3 PASS**.
  - Windows installer build + clean install + ACL + onboarding + controlled shutdown + non-destructive upgrade: **PASS**.
  - Playwright Chromium live E2E + 13 side-by-side RC114 vs production screenshots: **PASS** (visual acceptance remains pending owner review).
- **Still `NOT_RUN` / External Blockers:** Physical owner re-QA of installer & restored UI, physical Android APK QA, physical thermal printer & multi-device LAN acceptance, Windows code signing (installer remains explicitly unsigned), accountant-approved production financial policy, independent security review, and 66 independent human UAT cases. **Commercial HOLD · Production NO_GO.**
- **P0 Android Gradle Build Remediation (Worklets C++ API & Reproducible Lockfile):**
  - Inspected failed run `52535189538` (`:expo-modules-core:buildCMakeRelWithDebInfo[arm64-v8a]` missing `WORKLETS_STABLE_API_TARGET`).
  - Compared against working CP50 build (`.github/workflows/ci.yml` + `.github/gradle/worklets-stable-api.init.gradle`): wired the existing `.github/gradle/worklets-stable-api.init.gradle` (which reads `WORKLETS_STABLE_API_TARGET` dynamically from installed `react-native-worklets/CMakeLists.txt`), Android SDK `platforms;android-37.0` + `build-tools;35.0.0`, `ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a`, `npm ci`, production `usesCleartextTraffic` AAPT manifest guard, and APK SHA-256 checksum uploads into `.github/workflows/production-release.yml`.
  - Aligned `apps/production-mobile/package.json` `typescript` to `~6.0.3` and committed reproducible `apps/production-mobile/package-lock.json`.
  - Verified locally in isolated stage: `expo install --check` (`Dependencies are up to date`), `tsc --noEmit` PASS, `mobile.test.mjs` 3/3 PASS, `expo export --platform android` PASS (1,158 modules, 2.6MB `.hbc` + 10 RC114 food photos). Actual Gradle `:app:assembleRelease` for `production` & `qa` APKs triggered in GitHub Actions on push (`PENDING_CI` until both APK jobs succeed).
- **P0 Mobile Product Restoration (Direct CP50 Reuse & Live Local Hub Integration):**
  - Directly reused all 10 mature CP50 (`2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`) mobile screens & design-system files (`design-system.tsx`, `menu-assets.ts`, `sim-catalog.ts`, `sim-customer.tsx`, `sim-waiter.tsx`, `sim-kitchen.tsx`, `sim-cashier.tsx`, `sim-manager.tsx`, `sim-owner.tsx`, `sim-item-modal.tsx`) into `apps/production-mobile/src/` without modifying frozen `rc114/` or the known-good `package-lock.json`.
  - Built `LocalHubEngine` (`src/hub-engine.ts`) wiring all 6 CP50 workspaces directly to authoritative Production Local Hub APIs via `src/transport.ts` (TLS enforcement, durable `commandId`s, RBAC, exact integer IDR totals).
  - Built branded guided `OnboardingScreen` (`src/onboarding.tsx`) with `#202829` TAVORA header, visible labels, `#202D27` text on `#FFFFFF` inputs with `placeholderTextColor="#69736A"`, `tavora-pair://` & JSON pairing parser (no manual UUID friction), live `Uji Koneksi` diagnostics, masked password toggle, and safe-area insets.
  - Strict Production vs QA separation: QA APK (`id.tavora.pos.qa`) launches with familiar CP50 6-role `QaSwitchChip` + `RoleSwitcherModal` (`src/qa-engine.ts`) plus optional Live Hub mode; Production APK (`id.tavora.pos`) strictly excludes QA role switcher, auto-cash (`standaloneProfile() === false`), and synthetic seed.
  - Verified locally: clean `npm ci` (552 pkgs, 0 ERESOLVE warnings), `expo install --check` (`Dependencies are up to date`), `tsc --noEmit` PASS, `mobile.test.mjs` 4/4 PASS, `mobile-integration.test.mjs` 1/1 PASS (real `startHub` lifecycle, `WAIT` RBAC rejection, `Rp43.890` reconciliation, restart persistence), `expo export --platform android` PASS for both `production` and `qa` (1,168 modules, 2.8 MB `.hbc`, 36 assets). Native Android rendered screenshots: `NOT_RUN` locally (no Android emulator/device); Gradle APK builds triggered in CI (`PENDING_CI`).


## V1 Mega-Sprint 4 — Cumulative Product Reconciliation & Regression Closure — 2026-12-30

- **Remediation Preservation Matrix:** `docs/project-context/REMEDIATION_PRESERVATION_MATRIX.csv` (12/12 remediation gates `PRESERVED`, reconciled against `V1_PRODUCT_PARITY_MATRIX.csv`; confirmed `2fc5c0e0` mobile source has 0 diff vs `origin/work/cp36-cp40-ui-sync`, removed hardcoded `500/1000` display bps from `hub-engine.ts`, enforced `SELF_APPROVAL_FORBIDDEN` + `ORDER_LOCKED` in `qa-engine.ts`, and added manual cash-tendered input in Web Cashier).

- **Branch:** `work/v1-iteration-02-local-hub` (base `0f668ac0c0cbaf6221deab1306f08ab1550b41e9`; frozen `rc114/`, `apps/production-mobile/package.json`, and `apps/production-mobile/package-lock.json` untouched).
- **Parity Matrix:** Created `docs/project-context/V1_PRODUCT_PARITY_MATRIX.csv` (30 requirements audited across RC114 / CP50 / V1). Pre-MS4: `10 FULL`, `9 PARTIAL`, `5 MISSING`, `6 REGRESSED`. Post-MS4: `30 FULL` engineering parity (with explicit external hardware/policy/UAT gates remaining `NOT_RUN`).
- **Phase B — Complete Catalog & Image Studio Recovery (Schema v5):**
  - `apps/production-local-hub/media.mjs` + additive schema v5 (`hub_product_images`, `hub_catalog_item_meta`, `hub_outlet_branding`): Durable SQLite BLOB storage for original, 768px WebP photo, and transparent WebP cutout (survives restart, AES-256-GCM encrypted backup, isolated restore, and upgrade; authenticated LAN/BFF delivery via `GET /media/:key`).
  - Reuses `rc114/app/scripts/image-studio.py` when Pillow / optional local `rembg` (`u2netp.onnx`) is installed, PLUS built-in zero-dependency local browser Canvas processor (`apps/production-web/image-studio-client.js`) implementing 768px framing (`scale` 50–90, `x`/`y` -30..30, soft shadow) and exact border flood-fill background remover (`flat-canvas`) out of the box on clean Windows PCs.
  - Restored full 5-tab Catalog editor in `apps/production-web/app.js`: Menu & Studio Foto (descriptions, archive toggle, modifier group attachment, upload/replace/remove photo), Categories, Product Variants, Modifier Groups (min/max/defaults) & Options, and atomic Bulk CSV Import (`POST /catalog/import-csv` via `parseItemCSV`).
- **Phase C & D — Back Office & Operational Recovery:**
  - Restored 4-tab Back Office (`Persetujuan`, `Inventori & Resep` incl. recipes & waste, `Staf & Pairing Perangkat` issuing `tavora-pair://` links, `Outlet, Branding & Printer` incl. logo studio & receipt header/footer).
  - Customer Dapur displays actual merchant-uploaded photos (`blob:` URLs from authenticated `/hub/scoped/media/:key`) and an interactive Variant & Modifier Picker forwarding `variantId` + `optionIds` for server-authoritative integer IDR pricing.
- **Phase F — Permanent Installer, Existing-DB Detection & Scope Recovery:**
  - `apps/production-web/launch.mjs` + `apps/production-local-hub/server.mjs` (`hub.getScope()`) + `apps/production-web/server.mjs` (`resolveScope`): Automatically detects existing supported DB locations, fails closed with `MULTIPLE_DATABASES_DETECTED` when >1 DB exists, and hydrates authoritative `(tenantId, outletId)` directly from `hub.sqlite` (`hub_profile`) — permanently eliminating `OUTLET_SCOPE_REQUIRED`, `BOOTSTRAP_DENIED`, and manual `web-scope.json` workarounds.
- **Distinct Verified Test Results (Windows Node `v26.14.0`):**
  - Local Hub consolidated suite (`hub`, `core`, `sprint2`, `sprint3`, `ms4-parity`, `mobile-integration`): **41/41 PASS** (after updating 2 schema-version assertions from v4→v5).
  - Production Mobile suite (`mobile.test.mjs`): **4/4 PASS**.
  - Playwright MS4 UI E2E (`ms4_web_e2e.py`): **PASS** (`0` console errors, `0` page errors, `0` overflow; verified Image Studio `flat-canvas` cutout, uploaded `blob:` photo on menu card, variant+modifier picker, server-authoritative `Rp55.440`, `tavora-pair://`, outlet settings).
- **Remaining External Blockers (`NOT_RUN`):** Owner visual review of screenshots & physical re-QA of Windows installer + Android APKs, physical thermal printer & multi-device LAN QA, Windows code signing, accountant-approved production financial policy, independent security review, and 66 independent human UAT cases. **Commercial HOLD · Production NO_GO.**

## Mega-Sprint 5 independent QA

Starting candidate 994ffde3083bea3ce08156c179d4e62aab4e0e7e. Windows consolidated Node 22 suite 45/45 distinct; real Chromium guided bootstrap, catalog category CRUD and merchant item visibility, credentials/login and responsive views exercised. Independent parity claims revised in the MS5 columns; one exact formal case automated, eleven partial, 174 not run and 0/66 human UAT. Mobile receipt/cash mapping, Web category controls and draft inputs, local installer ZIP and existing ACL validation remediated. See MS5_QA_EVIDENCE.md and V1_ACCEPTANCE_EVIDENCE_MS5.csv. Open P0 synthetic mobile catalog wiring, rate-limiter workflow load, in-memory mobile workflows, dependencies, exact formal acceptance and external hardware/accounting/security/UAT gates. Commercial HOLD, Production NO_GO.

## MS5.1 targeted remediation

Windows Node 22 consolidated 46/46 PASS plus new static mobile fallback guard PASS (47 distinct cases with focused retests counted once). Full mobile project TypeScript and production/QA Expo exports PASS in isolated copy. Scoped live catalog, merchant image, quote, actual receipt data, durable customer/session service and held-cart claim/checkout, authenticated traffic quotas and POSIX private fixture mode corrected. Schema v6 migration and backup support; RC114 unchanged. MS5-09 remains open (three moderate transitive Expo fingerprint/minimatch advisories; no compatible patched 10.x). Ubuntu fixture correction pending fresh CI, local Linux unavailable. See MS5_QA_EVIDENCE.md. Commercial HOLD, Production NO_GO.
