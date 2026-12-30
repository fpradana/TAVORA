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

## 2026-12-25 — Physical Samsung Smoke Test & CP11–CP15 Product Experience Alpha (`work/cp11-cp15-alpha`)
- **Observed physical-device smoke test (Samsung Android, Dec 25, 2026, synthetic data only — NOT full production acceptance):** Standalone QA APK activated locally, Cashier opened shift with Rp1.000.000.000, sold Nasi Goreng (Rp35.000) + Es Teh (Rp15.000) = Rp57.750 (incl. 5% service + 10% PB1), cash Rp100.000 -> change Rp42.250, order `OPEN` -> `PAID`, remained accessible in airplane mode, Manager & Owner matched sales, shift closed locally with expected/actual Rp1.000.057.750 (variance Rp0) consistent across roles. Untested items (reboot persistence, sync, security acceptance, multi-device LAN/printers, human UAT) remain `NOT_RUN`.
- **CP11–CP15 implemented on branch `work/cp11-cp15-alpha` (from `work/cp6-cp10-batch` `3a93638`; `rc114-import` / `v0.1-beta-rc114` untouched at `d6cd23f`):**
  - Authoritative local SQLite restaurant simulation engine (`apps/mobile/src/sim-catalog.ts`, `sim-engine.ts`, `sim-store.ts`) sharing one DB (`tavora-sim-alpha-v1.db`) across all 6 roles with exact integer IDR math matching `@tavora/poc-core`, RBAC enforcement at engine layer, command idempotency, human-readable codes (`TVR-xxxx`, `STR-xxxx`, `SHF-xxx`, `KDS-xxxx`), multi-shift cycles preserving history & audit trail.
  - Native hospitality design system (`design-system.tsx`) with `SafeAreaProvider` (`app/_layout.tsx`), bottom inset padding (`ui.tsx`, sticky footers), clean Indonesian route titles, custom `DishThumb` visuals, itemized totals breakdown, receipt preview, and contextual large-opening-cash warning.
  - All 6 integrated role workspaces (`sim-cashier.tsx`, `sim-customer.tsx`, `sim-waiter.tsx`, `sim-kitchen.tsx`, `sim-manager.tsx`, `sim-owner.tsx`) wired through `sim-app.tsx` + `app/qa.tsx` behind `EXPO_PUBLIC_STANDALONE_QA === '1'` + `standaloneProfile()` (verified tree-shaken `0` occurrences in default Android bundle).
  - Manifest DAG synced: `EA312` `8e036bdf…` (2,857), `RC96` `edc77636…` (3,207), `RC102` `cb634773…` (3,214), `RC108` `e57933f0…` (3,223), `RC114` `1dfcadab…` (3,239).
  - Verified locally: `tests/cp11-cp15-sim.test.mjs` + `standalone-qa.test.mjs` + `cp8-security-financial-hardening.test.mjs` **15/15 PASS**; mobile/native regression **47/47 PASS**; mobile strict `tsc --noEmit` PASS; `expo export --platform android` PASS (standalone 3.5MB, default 3.3MB with 0 simulation strings); `test_rc*.py` **56/56 PASS**; `rc114_handoff.py --mode package` `PACKAGE_CHECK_ONLY`.
  - Commercial gate remains **HOLD**, Production **NO_GO**.
- **Next:** Download `tavora-standalone-qa-apk` from the triggered GitHub Actions CI run on `work/cp11-cp15-alpha` and execute the 17-step physical Android QA checklist on the Samsung device.

## 2026-12-25 — CP16–CP20 Native Visual Parity & Product Experience Overhaul (`work/cp16-cp20-visual-parity`)
- **Authoritative web visual parity reconstructed from:** `apps/unified-lab/customer.html` + `customer.css` (EA25/EA32/EA178 — Dapur by TAVORA), `apps/ops-lab/style.css` (EA11/EA15/EA24/EA25 — Cashier, Waiter Denah Meja, Kitchen dark-slate KDS), and `apps/owner-lab/style.css` (EA12/EA15/EA19 — Manager & Owner Management).
- **Offline food photography bundled:** Reused all 8 original `.webp` food photos from `apps/unified-lab/menu-images/` (`rice`, `tea`, `noodles`, `orange`, `satay`, `geprek`, `coffee`, `banana`) + 2 local PNG illustrations (`omelette.png`, `mineral.png`) in `apps/mobile/assets/menu/` via `src/menu-assets.ts` (zero `NG`/`SA`/`AG` text-initial placeholders, zero remote URLs).
- **All 6 native roles overhauled:**
  - `design-system.tsx`: Exact web token groups (`customer`, `ops`, `kds`, `owner`), `DapurBrandMark`, `OpsHeaderBar`, `FoodPhoto`, `QaSwitchChip` (discreet QA-only role switcher), `KeyboardAvoidingView`, `SafeAreaInsets`, EA14 dark `ToastBanner`, thermal dashed `ReceiptPreview`.
  - `sim-customer.tsx` + `sim-item-modal.tsx`: Alabaster `#F8F7F3` canvas, deep forest `#233D32` hero banner with floating `rice.webp` plate, pill category tabs with circular food thumbnails + counts, 2/3-col photo-led cards, dark `#233D32` item detail modal, floating `#294A39` cart jump pill, EA32 order tracker.
  - `sim-cashier.tsx` + `sim-waiter.tsx`: `tavora OPERATIONS` dark `#202829` chrome, `#243B34` primary KPI tile, photo-led POS grid, `#BD462F`/`#537E6D` bill sections, EA11 cash checkout (`#282B26` total, 2×2 quick denominations, `#EAF1E8` change), and EA11 `Denah Meja` floor plan with illustrated table+chair graphics & area grouping.
  - `sim-kitchen.tsx` + `sim-manager.tsx` + `sim-owner.tsx`: Dark slate `#182325` two-lane KDS (`Antrean baru` `#253335` / `Sedang dimasak` `#302E28`, `#FDFDF9` tickets with `#678F8C`/`#D2A34A` top bars, `#254B43`/`#6C4C18` CTAs), Manager operational supervision, and Owner executive dashboard (`#203D35` hero, actual shift bar chart `#537E6D`/`#203D35`, photo-led best-sellers, shift reconciliation).
- **Manifest DAG synced:** `EA312` `35f684db…` (2,868 `MATCH`), `RC96` `e7193549…` (3,218 `MATCH`), `RC102` `e3ba71b3…` (3,225), `RC108` `fc15a17c…` (3,234), `RC114` `725fdeec…` (3,250). Baseline `rc114-import` / `v0.1-beta-rc114` untouched at `d6cd23f`.
- **Verified locally:** `tests/cp11-cp15-sim.test.mjs` + `standalone-qa.test.mjs` + `cp8-security-financial-hardening.test.mjs` **16/16 PASS**; mobile/native regression **47/47 PASS**; mobile strict `tsc --noEmit` PASS; `expo export --platform android` PASS (standalone 3.6MB with 696KB bundled assets; default 3.3MB with `0` simulation strings); `test_rc*.py` **56/56 PASS**; `rc114_handoff.py --mode package` `PACKAGE_CHECK_ONLY`.
- **Still `NOT_RUN`:** Live Android emulator / multi-viewport native screenshot rendering (`emulator` binary unavailable on headless cloud VM), physical Samsung Android visual/functional QA of CP16–CP20 APK, reboot persistence, sync, Windows Node 26, UAT (`0/66`), PRD (`0/186`). Commercial **HOLD**, Production **NO_GO**.

## 2026-12-25 — Android CI timeout (run 51751023975, `c89ac15`)
- Cause: standalone, offline and shared release builds ran sequentially in one 60-minute job with cold caches (~12.5, ~19, ~18 min to the javac note; the third was cancelled before finishing).
- Fix: one matrix job per profile (`fail-fast: false`, 40-minute limit), Gradle output visible, actions moved to Node 24 majors. No app or `rc114/` change.

## 2026-12-25 — CP21–CP25 Physical QA Remediation, Financial Integrity & Hardening (`work/cp21-cp25-remediation-hardening`)
- **Owner-reported CP20 physical Samsung QA (`OWNER_REPORTED_PASS`, 16/16 scoped manual checks incl. airplane mode, Wi-Fi off, force stop, restart):** Recorded in `CP21_CP25_REMEDIATION_MATRIX.md` and codified into deterministic automated regression fixture (`tests/cp21-cp25-hardening.test.mjs`: `TVR-0001`/`STR-0001` Rp57.750 + `TVR-0002`/`STR-0002` Rp40.425 = Gross Receipts Rp98.175, Product Sales Rp85.000, Service Rp4.250, Tax Rp8.925, AOV Rp49.088, `SHF-002` variance `-Rp425` `"QA selisih kas"`).
- **Confirmed defects fixed (CP21–CP24):**
  - `KDS-01` & `KDS-02` (both confirmed): enforced `KITCHEN_ITEMS_INCOMPLETE` in `sim-engine.ts:completeKitchenTicket` + disabled UI button until all items checked; fixed KDS timer to derive from persisted `createdAt` (never resets on `Mulai memasak`) with 1s tick + `AppState` foreground resync.
  - `UI-01..UI-06`: `ScreenStatusBar` (`expo-status-bar`) dark icons on light Customer screen & light icons on dark Ops/KDS/Mgmt screens; non-clipping `SegmentedTabs`; formatted `CurrencyInput` with Indonesian thousands separators; TAVORA `ConfirmDialog`; `Total Pembayaran` on paid receipts; separated `QaSwitchChip` from operational alerts; safe-area bottom insets; capacity-accurate 2/4/6-seat `TableGraphic`; compact Customer/Cashier/KDS/Manager/Owner polish.
  - `FIN-01..FIN-02`: Owner dashboard clearly distinguishes Gross Receipts (`Penerimaan Kotor`), Product Sales Subtotal, Service Charges (5% QA), Tax Collected (10% PBJT/PB1 QA), Net Cash Movement, and shift reconciliation with operator & timestamps; `standaloneProfile()` guard on expected-cash autofill; `VARIANCE_REASON_REQUIRED` (`>=5` chars) on non-zero variance.
  - `SEC-01..SEC-03` & `MIG-01`: Customer session isolation (`customer_session_id`, `CUSTOMER_SESSION_MISMATCH`), SQLite immutability triggers (`CLOSED_SHIFT_IMMUTABLE`, `PAYMENT_IMMUTABLE`), numeric bounds (`assertMoney`), concurrency payment test, and non-destructive CP20→CP25 SQLite schema migration preserving all historical records.
- **Manifest DAG synced:** `EA312` `76265ccc…` (2,868 `MATCH`), `RC96` `6ef55076…` (3,218 `MATCH`), `RC102` `d4abc365…` (3,225), `RC108` `96148850…` (3,234), `RC114` `df2212c8…` (3,250). Baseline `rc114-import` / `v0.1-beta-rc114` untouched at `d6cd23f`.
- **Verified locally (`PASS`):** `tests/cp21-cp25-hardening.test.mjs` + `cp11-cp15-sim.test.mjs` + `standalone-qa.test.mjs` + `cp8-security-financial-hardening.test.mjs` **20/20 PASS**; mobile/native regression **47/47 PASS**; mobile strict `tsc --noEmit` PASS; `expo export --platform android` PASS (standalone `1` sim DB ref; default/prod `0`); `test_rc*.py` **56/56 PASS**; `rc114_handoff.py --mode package` `PACKAGE_CHECK_ONLY`.
- **Still `NOT_RUN`:** Emulator multi-viewport visual rendering (no emulator binary on headless VM), physical Samsung QA of CP25 APK & CP20→CP25 in-place upgrade install, Windows Node 26, independent UAT (`0/66`), PRD (`0/186`). Commercial **HOLD**, Production **NO_GO**.
- Result of the new run: pending.

## 2026-12-25 — CP26–CP30 Incremental Engineering Sprint (`work/cp26-cp30-incremental-sprint`)
- **CP26 (Durable customer session lifecycle):** Added `sim_customer_session` table and `getCustomerSession()` / `updateCustomerSession()` in `sim-engine.ts`; `snapshot().customerSession` persists active table, customer name, and `sessionId` across QA role switches and app force-stop/restart while rotating `sessionId` on table switches or explicit `startNewSession: true` so prior guest orders are never exposed.
- **CP27 & CP29 (Order lifecycle consistency & targeted native UX):** Added `ORDER_LOCKED` guard in `markKitchenItemReady`, idempotent `BILL_REQUESTED` handling in `requestBill`, stable `commandId` refs across retries + `runGuarded` async tap locks in `sim-customer.tsx` and `sim-cashier.tsx`, and clear active-session vs new-guest-session UI in `sim-customer.tsx`.
- **CP28 (Financial & operational integrity):** Replaced 200-order slice aggregation with full SQL aggregation over `sim_orders`, `sim_payments`, and `sim_order_items` (verified with 215 paid orders); added explicit `businessDate` boundary `[dayStartMs, dayEndMs)` for Manager `today*` metrics; enforced `VOID_REQUIRES_APPROVAL` for cashier post-confirmation cancels (routing through `requestApproval(VOID_ORDER)`); rejected `decideApproval(approve: true)` with `ORDER_LOCKED` when the order is already `PAID`/`CANCELLED` (rolling back cleanly); enforced strict customer session ownership on `requestBill` & `requestAssistance` including legacy `NULL`-session orders.
- **Manifest DAG synced:** `EA312` `b43658ce1fa2…` (2,868 `MATCH`), `RC96` `113aee03cd29…` (3,218 `MATCH`), `RC102` `6afad0f2cfdc…`, `RC108` `f08fb34eaeeb…`, `RC114` `00b2188b88d9…` (3,250). Baseline `rc114-import` / `v0.1-beta-rc114` untouched at `d6cd23f`.
- **Verified locally (`PASS`):** `tests/cp26-cp30-sprint.test.mjs` + `cp21-cp25-hardening.test.mjs` + `cp11-cp15-sim.test.mjs` + `standalone-qa.test.mjs` + `cp8-security-financial-hardening.test.mjs` **24/24 PASS**; mobile/native regression **29/29 PASS**; mobile strict `tsc --noEmit` PASS (0 errors; no mobile lint script configured); `expo export --platform android` PASS (`standalone=1`, `prod=0` sim DB refs); `test_rc*.py` **56/56 PASS**; `rc114_handoff.py --mode package` `PACKAGE_CHECK_ONLY`.
- **Still `NOT_RUN`:** Physical-device QA on CP30 APK, emulator visual QA, Windows Node 26, independent UAT, formal PRD. Commercial **HOLD**, Production **NO_GO**.


## 2026-12-26 — CP31–CP35 Incremental Operational Hardening (`work/cp31-cp35-operational-hardening`)

Source: `eb2e44b`. Skills loaded natively: `token-efficiency`, `caveman`, `ponytail`, `financial-security` (no repo fallback). RTK not used.

- **CP31:** rotated guest sessions are recorded in `sim_retired_sessions` (additive table) and rejected on order, bill and assistance (`CUSTOMER_SESSION_STALE`). Replayed `commandId` with a different guest, order or amount is rejected (`IDEMPOTENCY_PAYLOAD_MISMATCH`: create, pay, cancel, close shift). Identical open assistance requests collapse into one. A newer paid order no longer hides an older unfinished one; cancelled orders stay visible to their owner.
- **CP32:** one pending approval per order and kind; zero discount rejected; approval audit metadata carries request/order IDs, requester and before/after total. Manager UI disables approve for paid/cancelled orders.
- **CP33:** QA-only rate comment; aggregate Owner labels no longer hardcode 5%/10% (history may mix rates); per-order labels no longer round fractional rates. No calculation change.
- **CP34:** cancelled-order visibility (above) and error wording. No redesign.
- **Verified locally (`PASS`):** root tests `cp8`, `standalone-qa`, `cp11-cp15`, `cp21-cp25`, `cp26-cp30`, `cp31-cp35` **28/28**; mobile `tsc --noEmit`; EA312 and RC96 package verify; `test_rc*.py` **56/56**; `rc114_handoff.py --mode package`.
- **Manifest DAG:** EA312 `ca80c944…`, RC96 `fbc9e037…`, RC102 `65def2bb…`, RC108 `e07bcbe4…`, RC114 `66384bd2…`.
- **Open / deferred:** service charge accounting; PBJT/PB1 jurisdiction, rate and base; cash-variance approval thresholds; READY vs CLEANING after payment; whether a pending void should block payment; pending approval amount is not revalidated after items are added; sessions rotated before this build are not in the retired list; native UI redesign, multi-device sync, hardware.
- **`NOT_RUN`:** UI interaction tests, `expo export`, Android/emulator build (CI), physical QA.
- **Physical QA needed:** upgrade over CP30 keeps history; session persists after force-stop; new guest/table switch hides prior orders; cancelled order shows as cancelled; duplicate void request shows a message; stale approval can only be rejected.

Commercial **HOLD**, Production **NO_GO**.


## 2026-12-26 — CP35.1 corrective finalization (work/cp35.1-corrective)

- GitHub synchronization: remote `fpradana/TAVORA`, clean tracking branch and exact WIP HEAD `b06456b39fa9b70ee395a8b6f7e82958eda6d99a`. All five WIP commits retained. Edits and QA ran in a disposable detached worktree. Windows CRLF checkout conversion was reversed there for byte-integrity checks. Baseline tag and remote branch remain `d6cd23fcb1787246df36ddc351266a026a881fda`.
- Customer operations require the current session and matching table. Customer-scoped history returns no rows for obsolete or mismatched sessions. Assistance deduplicates within a guest session; rotating guests creates independent requests. Corrected older fixtures to establish actual sessions and use identical retry payloads.
- Approval financial snapshots invalidate changed orders and legacy pending requests with no snapshot. Reject stale requests and submit fresh requests. Verified unchanged money on rejection, concurrent approval exactly once, valid discount/void, and rollback on audit failure. Existing operational status progression remains supported.
- All five command actions use SHA-256 of normalized request data. Identical retries reproduce the stored result, changed or unfingerprinted legacy records fail closed. Open/close/create replays reject when a different shift is active. Explicit pay/cancel replays retain the original result without another mutation; a new payment must belong to the open shift. No new raw request payload retention; older records remain intact.
- Fresh local Windows QA (Node v26.14.0, Python 3.12.10): CP11-CP15 **5/5**, CP21-CP25 **4/4**, CP26-CP30 **4/4**, CP31-CP35.1 **13/13** PASS (26 distinct tests). Python QA **56/56 PASS**. Mobile strict typecheck **PASS**, including the native hash adapter, in an external dependency stage; Node 26 emitted the expected framework engine range warning (Node 22 specified). Engine/catalog isolated strict typecheck also passed.
- Manifest integrity: EA312 **2,868 MATCH**, RC96 **3,218**, RC102 **3,225**, RC108 **3,234**, RC114 **3,250**. RC114 handoff package-only **PACKAGE_CHECK_ONLY**, runner exit 0, classification DIAGNOSTIC_ONLY, no blocked prerequisites. Current source SHA-256 `af6917c17f6ea1813824517e92ad7d72ce9369226d66bd502bf7a6d20f142106`; RC96 `9dbbe7b6398cb97dd8bd4c345de4782851656e8dd96f2c8cca82a3284c956d95`; RC102 `af21e7ca8ec7fbe053ffc256ac1894b5c4dd00189cde51f552c6b5225f2491c7`; RC108 `2311755c2f8ea28c461a8fea95526e8a0368a036a38c58b048ba46d4b738bbc8`; RC114 `d57921155d8f92ccecfa842762bf84c67bffc38b4fdd3e3a5a9783f59598c81c`. Historical acceptance evidence retained.
- CI request: push corrective branch with `[ci-core] [ci-android]`. Full CI, APK, emulator and device QA remain NOT_RUN for this checkpoint locally. No CI polling required.
- Physical QA: upgrade over CP30/CP35 with history and legacy pending approvals; force-stop/restart and table/guest rotation; guest assistance isolation; stale approval rejection and fresh approval; retry payment, cancellation and shift close without duplicate money or incorrect shift selection. Independent UAT, hardware/LAN, accounting/tax policy and security acceptance remain open.

Commercial **HOLD**, Production **NO_GO**, release_authorized false.


## 2026-12-26 — CP36–CP38 Web–Mobile Design Parity (`work/cp36-cp40-ui-sync`)

- **GitHub sync:** Verified remote `fpradana/TAVORA`, fast-forwarded `work/cp36-cp40-ui-sync` to `467b7a72bceb5f2bd017c96e69838a588117b817` (all 5 ChatGPT WIP commits preserved: `f799bd3`, `938f6dc`, `4fc3f94`, `cf2f9b3`, `467b7a7`).
- **Parity audit & doc:** Added `docs/project-context/CP36_CP38_PARITY_MATRIX.md` grounded in `unified-lab/customer.css`, `ops-lab/style.css`, and `owner-lab/style.css`.
- **UI & a11y changes (no logic/schema/security/idempotency edits):**
  - `design-system.tsx`: added native geometric `SearchIcon` (replaces font-dependent `⌕` glyphs).
  - `sim-customer.tsx`: `SearchIcon`, search `accessibilityLabel` + 44×44 clear button, category pill a11y role/state/label, quick-add `+` 38→44 dp.
  - `sim-cashier.tsx`: `SearchIcon`, search `accessibilityLabel`, category pills `minHeight: 44` + a11y role/state/label + `showsHorizontalScrollIndicator`.
  - `sim-waiter.tsx`: floor filter pills `minHeight: 44` + a11y state, refined top-down `TableGraphic` rim/proportion (exact capacities preserved), table tile a11y label/hint.
  - `sim-kitchen.tsx`: item checkbox & CTA `accessibilityLabel`, item rows & CTAs `minHeight: 48`, `cf2f9b3` readiness labels preserved.
  - `sim-manager.tsx`: explicit `Kedaluwarsa` danger pill on stale approvals alongside disabled `Setujui` guard.
  - `sim-owner.tsx`: KPI cards wrap cleanly at narrow widths (`flexWrap: 'wrap'`, `minWidth: 136`), accessible shift chart label, `938f6dc` zero-value bars preserved.
- **Verified locally (`PASS`):** Targeted Node tests (`cp8`, `standalone-qa`, `cp11-cp15`, `cp21-cp25`, `cp26-cp30`, `cp31-cp35`) **37/37 PASS** (`4.68s`).
- **`NOT_RUN`:** Local mobile `tsc --noEmit` (no local `node_modules`), `expo export`, native/emulator screenshots (320/360/390/768/1024 dp), physical device QA, full Playwright.
- **CI requested:** Push with `[ci-core] [ci-android]` (no local APK build or CI polling). Commercial **HOLD**, Production **NO_GO**.


## 2026-12-26 — CP38.1 Package Integrity Remediation (`work/cp36-cp40-ui-sync`)

- **CI failure investigated:** Run `51962951699` / job `160660165442` on `c510ca5885184aec3e806e51aa5c9112b66211ed` (`EA312` 2,868 MATCH, `RC96` 3,218 MATCH, Python `56/56 PASS`, `RC114` package handoff failed with `file mismatch: qa/rc102_closeout.py`).
- **Root cause:** Dependency-ordering bug in CP36–CP38 — anchor constants in `qa/rc102_closeout.py`, `qa/rc108_readiness.py`, and `qa/rc114_handoff.py` were updated *after* writing `RC102`/`RC108`/`RC114` manifests. No CRLF difference (`git_crlf=False`, `wt_crlf=False`).
- **Fix (strict dependency order, zero app/logic/UI/fixture changes):**
  1. Re-hashed `qa/rc102_closeout.py` into `RC102_PACKAGE_MANIFEST.json` (`225ccd664a10e9d7292087ed1b1479f0b16d20cdd82ddc72f7f14cc5d7cbca70`).
  2. Updated `qa/rc108_readiness.py` `ANCHOR`, then re-hashed `RC102`, `qa/rc102_closeout.py`, and `qa/rc108_readiness.py` into `RC108_PACKAGE_MANIFEST.json` (`b7a07e0cc358a43109ac7495edac99cba7c1051c6edbff2ba98b3659c345b38b`).
  3. Updated `qa/rc114_handoff.py` `ANCHOR`, then re-hashed `RC102`, `RC108`, `qa/rc102_closeout.py`, `qa/rc108_readiness.py`, and `qa/rc114_handoff.py` into `RC114_PACKAGE_MANIFEST.json` (`a507a81fe20fa5bbbac4b2026bcf75874358ea03e5423c19f57ae65b7d35d055`).
- **Verified locally:**
  - All 5 manifests (`EA312` 2,868, `RC96` 3,218, `RC102` 3,225, `RC108` 3,234, `RC114` 3,250): **0 missing, 0 real mismatches**.
  - Exact package gate on canonical LF temp stage outside repo (`rc114_handoff.py <tmp> --mode package --confirm-synthetic`): **EXIT `0`**, `PACKAGE_CHECK_ONLY`, `runner_state: PASS`, `blocked_prerequisites: []`, `package_files: 3250`, `classification: DIAGNOSTIC_ONLY`, `summary_sha256: 6f6d437e45e019f304dbd452dea0fd5234bd4bd118e064a225c5516ab864af63`.
- **CI requested:** Push with `[ci-core]` (no CI polling, no local APK build). Commercial **HOLD**, Production **NO_GO**.

## 2026-12-26 — CP39–CP40 Shared Authority Hardening & Regression

- Remote `fpradana/TAVORA`; clean branch `work/cp36-cp40-ui-sync` fast-forwarded to exact base `079af86ee8a08e5e266572f961fb5623f802619a`. QA/editing in detached disposable worktree, canonical bytes. Prior CP38.1 CI run 51966373889 4/4 PASS.
- Fresh local Node v26.14.0: `node --test` over native-unified, shared-authority, waiter-draft, ea218-native-recovery, ea272-recovery-security, ea37-lan-recovery, unified-workspace, unified **90/90 PASS** (3.15s). Second `node --test` run over native-unified, ea260-offline-sync, financial-hardening and native-offline-adapter **92/92 PASS** (1.99s), 18 repeated tests. New one-case regression verifies session change after successful actual HTTP commit keeps original journal entry and exact replay creates one request. No runtime defects demonstrated, no runtime logic edits. Full acceptance mapping in CP39_SYNC_FOUNDATION.md.
- Mobile strict TypeScript `tsc --noEmit -p apps/mobile/tsconfig.json` PASS / exit 0 using existing isolated dependencies refreshed with current mobile sources. Node 22 is framework target; Windows host acceptance remains unverified.
- Manifest DAG (all MATCH, no missing/mismatch): EA312 `d67b036ce862e4a06d236de7f04ce7ccbbd88fea2ad8fd9ac64960427f92d9f2` (2,868); RC96 `7a96c295065e986433cdf95c6226bd52da524d9224258be16ec266bfc0aa7089` (3,218); RC102 `c2b5eb0faf93bf39c9b3b0d2ba16fe7167a95df4190abb27cbaab6f6b8ed4637` (3,225); RC108 `b78e00c224d8c4ebe84abfa0ab7d969d489a8c6f4db05460d5cf0f5252bea110` (3,234); RC114 `50b553b375f7e017a0941f6ccd49b42e6fd197dc7d5634f66dd16ebaca25aa2b` (3,250). All nine packaged changes matched staged Git blobs. Historical fixtures preserved.
- RC114 `python -B rc114/qa/rc114_handoff.py <external> --mode package --confirm-synthetic` exit 0, PACKAGE_CHECK_ONLY, runner PASS, DIAGNOSTIC_ONLY, no blocked prerequisites, summary SHA-256 `6a0dbf7db7082adf2d7eae4d07b422dbf68bb81d6668ac377a9087e1005844ef`.
- Next: CI core and Android requested via `[ci-core] [ci-android]`; CI evidence pending. No agent CI polling, local APK build or full CI regression. CP37/CP38 still partial; real Android/LAN partition and printer acceptance, security/accounting approvals, independent UAT and formal PRD remain open. Commercial HOLD, Production NO_GO, release_authorized false.

## 2026-12-28 — CP41–CP50 readiness execution

- Synchronized designated branch to `5605daec6cfdf52a3be65e12180415049d1c083f`, preserving all WIP; isolated disposable worktree. Runtime package unchanged from CP40 `14d841d295e4aa213dcd4a15ffa87a51766b2552`.
- Fresh local Windows regression, Node v26.14.0: registered 122 suites 1,235/1,235 PASS after external Pillow 13.0.0 recovery of four initial media failures; RC90/host 60/60, six root suites 37/37, Python 56/56, EA312/RC114 package handoff PASS. Current cloud core jobs 4/4 PASS on run 52275410016; full browser matrix pending. CP40 seven CI jobs and three APK artifacts verified. No runtime/test/dependency/migration changes.
- Added CP41_CP50_EXECUTION.md and CP49_REQUIREMENT_EVIDENCE.csv with checkpoint acceptance/evidence, 67 requirements/186 cases, performance sample, audit finding, candidate notes and rollback plan. Dependency audit 3 moderate entries in Expo/fingerprint/minimatch, approval needed for compatible remediation. No local SDK/emulator/hardware; production and formal gates remain blocked. Next: capture browser CI result, owner decision on dependency remediation, physical upgrade and UAT evidence. Commercial HOLD / Production NO_GO.

### CP46/CP50 follow-up after `e5f9f79c5a2355301be90510ac36af6aa012eba0`

- Owner approved compatible evaluation and scoped major transitive override on QA branch. Expo 58.1.5 / fingerprint 0.22.0 retained; minimatch 11.0.10 audits zero findings in fresh Android lock. Old CP40 lock rejected; candidate accepted. Native-stage propagation and lock guard regression, no runtime behavior changes. Local strict TS, Expo check, fingerprint generation, Android export, 5,220 matcher comparisons, 43/43 targeted, 1,236/1,236 full, Python 56/56 PASS. New signed build required due source marker change.
- Browser run 52275410016 FRESH_CLOUD_FAIL / RUN_NON_PASS, core 4/4 SUCCESS; exact browser cases unknown due original upload step skip. Corrected current RC96 full and closeout expectations (1,236 / 1,296 and current source manifest count) with historical expectations retained. CI exports allowlisted non-pass evidence while preserving exit code. Manifest DAG all MATCH; hashes and details in CP41_CP50_EXECUTION.md.
- Next: verify `[ci-core] [ci-android] [ci-browsers]` result at new commit; physical and formal gates remain open. Commercial HOLD / Production NO_GO.

### CP43/CP46 approved Prisma override follow-up after `b502cf40b6a980aa1a7633f8c8275300507b7dcb`

- Owner approved isolated evaluation and application of scoped `@prisma/config` effect 3.22.1 and `prisma` mysql2 3.27.0 overrides; Prisma 7.10.1 retained. Full resolved workspace audit 4 high to 0 findings; Node 22 Prisma validate/generate/API typecheck/read-only diff PASS; local 43/43 targeted, Python 56/56 and five manifests MATCH. Mobile-stage marker byte-identical; prior b502cf4 Android/browser CI still under verification. Core CI requested at new commit; application/Migration SQL unchanged. See CP41_CP50_EXECUTION.md for exact hashes and findings. Commercial HOLD / Production NO_GO.

### Final verified CP41–CP50 handoff

- Evidence commits `e5f9f79c5a2355301be90510ac36af6aa012eba0` (regression/mapping), `b502cf40b6a980aa1a7633f8c8275300507b7dcb` (approved fingerprint override and repaired current browser gate), `a45435c0df4fc1b01588d72758522edf63d38b28` (approved Prisma transitive overrides). Remote push verified each. Final docs-only closeout records CI evidence; no production runtime or financial changes.
- GitHub CI 52278206305 at b502cf4 **8/8 SUCCESS**, exact RC108 bundle independently verified FULL_RUN_ARTIFACTS_CONSISTENT, 1,296/1,296, 23 groups and 142/142 browser entries. Artifact 18044117048 standalone, 18043267861 shared, 18045345237 offline, SHA256SUMS and lock/source marker verified. Actual APK lock audit 0 findings. CI 52279826967 at a45435c **4/4 core SUCCESS**. Mobile marker identical; latest package/browser hashes distinguished in CP41_CP50_EXECUTION.md. No rebuild required for unchanged mobile stage.
- Chrome visual 7/7 PASS, 320–1440 px and reduced motion; CP48 table benchmark PASS after external UTF-8 retry. No emulator or physical Android. Next action: owner tests latest standalone APK upgrade without data reset using CP41_PHYSICAL_QA_CHECKLIST.md; obtain physical LAN/printer/independent UAT/formal PRD/security/accounting evidence and approved production architecture. Commercial HOLD, Production NO_GO, release_authorized false.

## V1 Iteration 2 — production-oriented Local Hub foundation

- Branch `work/v1-iteration-02-local-hub` created from immutable `work/cp36-cp40-ui-sync` at `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`. Read required planning documents from `planning/v1-production-roadmap` at `012b390391275f7a2c7ee66649c2aa91b91ccc31`. Planning branch and baseline not merged or modified. Disposable worktree `D:/AI/Projects/TAVORA-v1-iteration02`.
- Added separate `apps/production-local-hub` package (auth adapter, SQLite store/profile and bootstrap, scoped identity service, hardened loopback server, CLI, regression tests); source, dependencies, manifests and fixtures under RC114 unchanged. One-time token generated and digest persisted, consumed atomically with owner/bootstrap, cold recovery scope IDs or pre-bootstrap token rotation. Real Windows ACL and local storage checks, one outlet/tenant, restart invalidation, device proof per request, scoped role checks, append-only sanitized audits, request limits. LAN disabled until secure pairing/cert lifecycle exists. Operational readiness false by design.
- Fresh Windows Node **22.24.0**: `node --test tests/hub.test.mjs` **21/21 PASS**, `auth/poc/offline-auth/unified` **99/99 PASS**, `ea272-recovery-security/ea37-lan-recovery` **8/8 PASS**, JS syntax and CheckJS PASS. Initial 78/78 Node26 baseline was repeated under Node22. Full RC114 regression skipped (no shared core or packaged changes), CI/physical NOT_RUN. See `docs/product/iterations/ITERATION_02_IMPLEMENTATION.md` for exact logs, evidence, failures corrected and remaining limitations.
- Next bounded iteration: review catalog-core and integrate scoped authenticated catalog/outlet configuration with explicit approved operational-activation policies. Do not activate stock/tax/service policies without owner/accountant approval. Secure LAN TLS, native, backup/restore, production credential recovery, physical device and formal acceptance remain open. Commercial HOLD / Production NO_GO.

## V1 Iterations 2.1 + 3 — Windows ACL and outlet/catalog/financial draft slice

- Synced existing branch `work/v1-iteration-02-local-hub` to verified remote `27dfcf9fb04b9d344210ba1c7d4bec590798a48a`, preserving all commits. Planning baseline unchanged. CI 52336846407 historical Windows 0/21 at pre-init parent ACL guard; old generic error cannot identify failed remote predicate. Phase A `0fc1bc96333ee0da148df1f6bb66de003d2640c9` adds explicit fixture owner/current-owned newly created paths, precise ACL predicates, no arbitrary principals/CI bypass. Fresh local Windows 22/22 PASS, typecheck PASS.
- Phase B `configuration.mjs` plus hub storage/identity/server/package/tests: atomic scope/re-auth/mutation/audit, migration v1→v2 transactional and non-destructive, versioned outlet configuration, immutable catalog revisions with integer server quote and archive/stale guards, explicit effective-dated financial drafts and activation rejection pending owner/accountant approval. Tests 29/29 final hub, 43/43 catalog-core, syntax/CheckJS PASS. No shared RC114 changes or dependency upgrades. Full local hub justified by schema and identity changes; no full RC114, APK or browser matrix. See iteration evidence and runbook for exact logs/contracts.
- Push existing branch once Phase B committed, dedicated Local Hub CI pending; do not poll. Next: obtain approved financial charge/base/rounding and activation rules plus independent review, then first order vertical slice using immutable catalog/charge revisions. LAN/physical/secure backup and formal acceptance open. Commercial HOLD / Production NO_GO; no merge or deploy.


## 2026-12-29 — Mega-Sprint 1: Production Core Completion (`work/v1-iteration-02-local-hub`)

- **Base:** `3eb04828c04f8257b931a7a72aee27ad384b6ccb`. Frozen RC114 baseline (`rc114/`) untouched.
- **Delivered in `apps/production-local-hub/`:**
  - Execution A (`825819b`): Windows ACL sidecar close-path claiming (`store.mjs`) + elevated Windows fixture ownership (`tests/hub.test.mjs`).
  - Execution B (`financial.mjs`): Deterministic BigInt integer IDR financial engine (4 rounding modes, 2 rounding stages, inclusive/exclusive tax, configurable taxable base, largest-remainder proportional discount allocation, overflow guard) + non-self-approved policy governance (`POST /financial-config/approve`, fail-closed `POST /financial-config/activate`).
  - Execution C & D (`operations.mjs`, `store.mjs`, `server.mjs`): Additive schema v3, durable command idempotency (`hub_idempotency`), tables, dine-in/takeaway orders, hold/recall, catalog/policy snapshots, station-split KDS (`KITCHEN_ITEMS_INCOMPLETE`), anti-self-approval + stale snapshot approvals (`DISCOUNT`/`VOID`/`REFUND`), split/merge, shifts, cash movements, handover, split tender (`CASH`/`MANUAL_CARD`/`MANUAL_QRIS`), immutable receipts, controlled refunds, closed-shift immutability triggers.
  - Execution E (`inventory.mjs`): Ingredients, item/option recipes, immutable stock ledger, waste, stock count, movement reversals, and 6 reconciled Manager/Owner reports (`sales`, `payments`, `shifts`, `cash-reconciliation`, `inventory`, `audit`).
  - Execution F (`tests/core.test.mjs`): Full 19-step integrated restaurant vertical slice + adversarial security, concurrency, replay, stale approval, refund duplication, closed-shift, overflow, and partial-failure rollback tests.
- **Verification:** `npm run check` + `npm test` (`tests/hub.test.mjs` 29 + `tests/core.test.mjs` 4 = **33 distinct tests PASS** on Windows Node v26.14.0). Linux/Windows GitHub Actions CI triggered on push (not polled).
- **Remaining blockers:** Production accountant-signed financial policy activation, LAN TLS/pairing certificates (currently `LOOPBACK_ONLY`), encrypted-at-rest backup/restore, physical Android/printer/LAN QA, independent security/accounting review, UAT. Commercial **HOLD**, Production **NO_GO**.


## 2026-12-29 — Mega-Sprint 2: Product Integration & Resilience (`work/v1-iteration-02-local-hub`)

- **Base:** `36596cbadf9dbe8565aec6b109689c4999f768fc` (Mega-Sprint 1 CI `52528989976`: `windows-latest` **SUCCESS**). Frozen `rc114/` untouched.
- **Delivered:**
  - **Execution A:** Operational discovery & filters (`GET /orders`, `GET /shifts`, `GET /approvals`, `GET /receipts`, `GET /receipts/:orderId`, `GET /catalog/versions`, report `fromMs`/`toMs`).
  - **Execution B (`apps/production-web/`):** Live Production Web BFF + RC114-token UI (no `localStorage` business DB, explicit error/disconnected states).
  - **Execution C (`apps/production-mobile-adapter/`):** Production React Native adapter with `assertProductionBuild` QA-flag guard, persistent `credentialStore`, role-scoped endpoint guards, integer IDR formatter.
  - **Execution D (`lan.mjs`, `client.mjs`, `server.mjs`):** TLS 1.3 LAN transport with SHA-256 cert pinning, expiring single-use pairing codes, atomic device replacement, safe idempotent retries (plaintext LAN still fails closed).
  - **Execution E (`printing.mjs`):** Durable print queue, `commandId` dedupe, `UNCERTAIN` delivery tracking, authorized reprint & cash drawer, simulated adapter (`hardwareVerified: false`).
  - **Execution F (`backup.mjs`):** Consistent `VACUUM INTO` + AES-256-GCM encrypted backup, AAD/wrong-key/tamper preflight rejection, isolated restore with SQLite integrity & count verification.
  - **Execution G (`tests/sprint2.test.mjs`):** Full 21-step E2E product proof across TLS Hub + Web BFF + Mobile Adapter + Print Queue + Encrypted Backup/Restore.
- **Verification:** 16 runtime `.mjs` syntax checks PASS; **35/35 distinct tests PASS** (`tests/hub.test.mjs` 29 + `tests/core.test.mjs` 4 + `tests/sprint2.test.mjs` 2) on Windows Node v26.14.0.
- **Remaining blockers (Mega-Sprint 3 release consolidation):** Production accountant-signed financial policy activation, real CA/LAN certificate provisioning UX, physical Android APK/device QA, physical ESC/POS thermal printer & cash drawer hardware acceptance, physical LAN partition testing, independent security/accounting/privacy sign-off, human UAT. Commercial **HOLD**, Production **NO_GO**.


## 2026-12-29 — Mega-Sprint 3: Release Candidate Consolidation (`work/v1-iteration-02-local-hub`)

- **Base:** `c0a884b1ce20064aae790b66a1b714b5570b8b2c` (Mega-Sprint 2 CI `52531273588`: Windows + Ubuntu Node 22 **SUCCESS**). Frozen `rc114/` untouched.
- **Security fixes:** XSS escaping (`app.js`), per-request BFF auth isolation + CSP + `X-Frame-Options: DENY` + CSRF Origin/Host guards (`production-web/server.mjs`), `NODE_ENV=production` synthetic-policy lock (`financial.mjs`), CLI `backup`/`restore-preflight`/`restore`/`diagnose` (`run.mjs`).
- **Product & packaging:** Full interactive Production Web POS (`apps/production-web/`), portable package builder (`scripts/package-portable-hub.mjs`, `PORTABLE_ONLY_NO_MSI`), formal release gate matrix (`docs/project-context/RELEASE_GATE_MATRIX_V1.md`), CI workflow expanded (`.github/workflows/local-hub.yml`).
- **Verified locally:** 17 runtime `.mjs` syntax checks PASS; **38/38 distinct Node tests PASS** (`hub.test.mjs` 29 + `core.test.mjs` 4 + `sprint2.test.mjs` 2 + `sprint3.test.mjs` 3) on Windows Node v26.14.0; real Playwright Chromium live onboarding/login/responsive check (`360x800`, `768x1024`, `1280x800`) **PASS** (0 overflow, `min_button_px: 44`, 0 console errors).
- **Incomplete / external blockers:** Native React Native Android TLS pinning & production Expo APK wiring (`PARTIAL`/`NOT_RUN`), signed Windows MSI installer (`NOT_RUN`, portable package delivered), physical Android/ESC-POS printer/cash-drawer/LAN partition acceptance (`NOT_RUN`), accountant-signed financial policy (`PENDING`), independent security/accounting review & 66-case human UAT (`0/66`). Commercial **HOLD**, Production **NO_GO**.


## 2026-12-29 — Final Engineering Closure (`work/v1-iteration-02-local-hub`)

- **Base:** `3f91e21e40c1aefb98ed57ac82ef02e8bc98a0a4` (CI `52532689959` **SUCCESS**). Frozen `rc114/` untouched.
- **Delivered:**
  - `apps/production-mobile/`: Real Expo SDK 58 React Native app (`app.config.js`, `plugins/with-native-tls-pinning.cjs`, `src/{tokens,transport,secure-storage}.ts`, `app/{_layout,index}.tsx`, `tests/mobile.test.mjs`). Pure RN transport (zero `node:*` imports), native Android `network_security_config.xml` SHA-256 pin-set plugin, `expo-secure-store` credentials, strict production vs QA build profiles (`id.tavora.pos` / `id.tavora.pos.qa`).
  - `scripts/build-windows-installer.mjs`: Real unsigned Windows installer (`TAVORA-LocalHub-Setup-Unsigned.exe`, 262,144 B) + `install.ps1` verified for clean install and non-destructive upgrade preserving `hub.sqlite`.
  - `.github/workflows/production-release.yml`: Automated CI workflow uploading unsigned Windows installer, portable package, Production Android APK, and QA Android APK with SHA-256 checksums.
- **Verified locally:** `apps/production-mobile/tests/mobile.test.mjs` **3/3 PASS**; Windows installer build + clean install + non-destructive upgrade **PASS**; full Playwright Chromium Web POS E2E (Bootstrap→Shift→Order→KDS→Serve→Bill→Pay→Receipt→Close→Owner Report) **PASS** (`console_errors: 0`, screenshots at `1280x800`, `768x1024`, `360x800`). Local Hub backend suite **38/38 PASS** (unchanged since `3f91e21`).
- **Remaining external release gates (`NOT_RUN` / `PENDING`):** CI Android APK compile outcome (triggered on push, not polled), Windows code-signing certificate, physical Android device QA & native TLS pin test, physical ESC/POS thermal printer & cash drawer hardware QA, physical multi-device LAN partition test, accountant-signed financial policy (`ACCOUNTANT_SIGNED`), independent security/accounting/privacy sign-off, 66-case human UAT. Commercial **HOLD**, Production **NO_GO**.


## V1 Mandatory Product Restoration & Physical QA Remediation — 2026-12-29

- **Branch:** `work/v1-iteration-02-local-hub` (base `8357d7a928eed40da0825a8d23a3a636d6ffdd04`; frozen `rc114/` untouched).
- **Reused RC114 Reference Paths (read-only source):**
  - `rc114/app/apps/unified-lab/menu-images/*` (8 `.webp` food photos + 3 `.svg` placeholders served at `/assets/menu/*`)
  - `rc114/app/apps/unified-lab/customer.css`, `rc114/app/apps/ops-lab/style.css`, `rc114/app/apps/owner-lab/style.css` (visual identity, layout, floor plan, KDS, owner hero)
  - `rc114/app/apps/mobile/src/design-system.tsx` & `rc114/app/apps/mobile/assets/menu/*` (10 mobile food images copied to `apps/production-mobile/assets/menu/`)
- **Key Fixes Delivered:**
  - **P0 Installer ACL:** Dedicated protected sibling parent `%LOCALAPPDATA%\TAVORA-LocalHub-Private` + nested `Data` directory; `%LOCALAPPDATA%` untouched; ACL checks preserved intact. Verified clean install, auto-init, controlled shutdown, scope persistence, and non-destructive upgrade.
  - **P1 One-Click Startup & Guided Onboarding:** `apps/production-web/launch.mjs` + `TAVORA-POS.cmd` + Start Menu/Desktop shortcuts; in-memory bootstrap token (never printed); masked password with 12-char rules; auto-login directly to Owner Business Dashboard; zero raw UUIDs or internal jargon.
  - **P1 Restored Web & Native UI:** Full RC114 visual parity wired 100% live to Local Hub APIs, strict `style-src 'self'` CSP with 0 console errors, 0 overflow across desktop/tablet/phone.
- **Verification:** Local Hub **38/38 PASS**, Mobile **3/3 PASS**, Installer clean-install/upgrade **PASS**, Playwright live E2E **PASS** (13 side-by-side screenshots captured for owner review).
- **Gate Status:** Commercial **HOLD** · Production **NO_GO** (pending owner visual review, physical Android/printer/LAN QA, unsigned installer code-signing decision, accountant financial policy approval, independent security review, and independent UAT).
- **P0 Android Gradle Remediation:** Wired `.github/gradle/worklets-stable-api.init.gradle` + Android SDK 37 + `arm64-v8a` + `npm ci` + production `usesCleartextTraffic` AAPT check into `.github/workflows/production-release.yml`; aligned `typescript` to `~6.0.3` and committed `apps/production-mobile/package-lock.json`. Local `expo install --check`, `tsc --noEmit`, `mobile.test.mjs` (3/3), and `expo export --platform android` PASS. Gradle `:app:assembleRelease` for `production` & `qa` APKs remains `PENDING_CI` until GitHub Actions run completes and uploads both APKs + `SHA256SUMS.txt`.
- **P0 Mobile Product Restoration:** Directly ported all 10 CP50 (`2fc5c0e0`) screens/components into `apps/production-mobile/src/` (frozen `rc114/` & known-good `package-lock.json` untouched). Wired `LocalHubEngine` (live API), `QaRestaurantEngine` (QA-only), and branded guided `OnboardingScreen` (readable Android contrast, `tavora-pair://` parser, connection diagnostics). Verified clean `npm ci`, `expo install --check`, `tsc --noEmit`, `mobile.test.mjs` (4/4), live `mobile-integration.test.mjs` (1/1), and `expo export --platform android` (`production` & `qa`). Native emulator screenshots: `NOT_RUN` locally. Android APKs remain `PENDING_CI` until CI builds and uploads both artifacts with `SHA256SUMS.txt`.


## V1 Mega-Sprint 4 — Cumulative Product Reconciliation & Regression Closure — 2026-12-30

- **Remediation Preservation:** `docs/project-context/REMEDIATION_PRESERVATION_MATRIX.csv` (12/12 gates `PRESERVED`, reconciled with `V1_PRODUCT_PARITY_MATRIX.csv`).

- **Branch:** `work/v1-iteration-02-local-hub` (frozen `rc114/` and mobile lockfile untouched).
- **Deliverables:** `V1_PRODUCT_PARITY_MATRIX.csv` (30 requirements: 10→30 engineering FULL), Schema v5 `media.mjs` (SQLite BLOB Image Studio + item metadata + branding), browser Canvas flat background remover (`image-studio-client.js`), 5-tab Catalog editor (Menu+Studio Foto, Categories, Variants, Modifiers, CSV import), 4-tab Back Office (Approvals, Inventory+Recipes+Waste, Staff+`tavora-pair://`, Outlet+Branding+Printers), Customer Variant/Modifier Picker with real uploaded `blob:` photos, and permanent existing-DB detection + `hub.sqlite` authoritative scope recovery (zero manual `web-scope.json`).
- **Verification:** Local Hub **41/41 PASS**, Mobile **4/4 PASS**, Playwright MS4 E2E **PASS** (0 console/page errors, 0 overflow). CI triggered on push for Windows installer, portable package, and `production` + `qa` Android APKs. **Commercial HOLD · Production NO_GO.**

## Mega-Sprint 5 independent QA handoff

- Start: 994ffde3083bea3ce08156c179d4e62aab4e0e7e; branch work/v1-iteration-02-local-hub.
- Evidence: MS5_QA_EVIDENCE.md; V1_ACCEPTANCE_EVIDENCE_MS5.csv; independent columns in feature parity and remediation matrices.
- Windows Node 22 45/45 distinct tests, current strict engine TypeScript and syntax checks; real browser 35 viewport captures with guided onboarding, category CRUD, merchant item visibility and authentication. Installer staged clean setup and byte-identical database upgrade; insecure existing ACL rejected unchanged.
- Remediation: immutable Hub receipt/tender/financial mappings, category edit/archive/restore, explicit financial draft rates, Windows ZIP build fallback and existing ACL fail-closed checks; MS4 + mobile-integration tests included in dedicated Hub CI.
- Open: live mobile screens still use synthetic menu/table/policy data, local service/held cart persistence, rate-limit workload, audit 3 moderate findings, full exact formal/UAT/physical/accounting/security gates. No merge, no production release. Commercial HOLD, Production NO_GO.

## MS5.1 handoff

- Starting SHA a595dae6af8dbfffd8ee55532fe02d9536aa296d, branch work/v1-iteration-02-local-hub.
- Windows 46/46 consolidated, 13/13 focused, additional mobile guard PASS (47 unique), full mobile TypeScript and two Expo exports PASS. Durable held cart recovery/atomic checkout, service request, scoped merchant quote/image/branding, stale customer/session and rate budget tests. Schema v6, no baseline or dependency lockfile changes.
- MS5-09 remaining: Expo 58.1.5 / @expo/fingerprint 0.22.0 / minimatch 10.2.6; no vendor-compatible patched version. Ubuntu fixture 0700 correction pending fresh CI. No owner manual QA until automated blockers addressed.
- Evidence and exact limitations in MS5_QA_EVIDENCE.md. Commercial HOLD, Production NO_GO; no main merge.
