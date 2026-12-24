# EA300 — Closed localhost pilot feature freeze baseline

Start with `MULAI_EA300.txt` and `START_PILOT.cmd`. Updated first-run landing, narrow manual-login pilot entry, scope-specific 66-case UAT structural review (60 required under localhost-only proposal). See `docs/EA300_PILOT_FREEZE.md`. Feature additions paused pending independent acceptance; no production, native or physical device approval.

# EA296 — Procurement worklist and pilot scope

Invoice loaded-data summary, payment-status filter, source references, empty receipt candidate state and role-scoped PO actions. Start with `MULAI_EA296.txt`; see `docs/EA296_PILOT_WORKFLOW.md`. Synthetic closed web candidate only.

# EA290 — Supervisor health workspace and procurement reconciliation

Start with `MULAI_EA290.txt`. Local historical JSON report viewer and read-only PO/return/transfer/count reconciliation. See `docs/EA290_HEALTH_WORKSPACE.md`. No live health endpoint or production acceptance.

# EA284 — Cold operational health and stock reconciliation

Start with `MULAI_EA284.txt`. Combined read-only SQLite/finance/inventory check and 58-case independent UAT template. See `docs/EA284_HEALTH_DIAGNOSTICS.md`. No new UI or production acceptance.

# EA278 — Cold financial reconciliation and supervisor triage (synthetic pilot)

Start with `MULAI_EA278.txt`. Stopped-server individual journal validation and existing financial report reconciliation, sanitized diagnostic codes and 54-case UAT template. See `docs/EA278_FINANCE_DIAGNOSTICS.md`. No production acceptance.

# EA272 — Recovery security and pilot support (synthetic pilot)

Start with `MULAI_EA272.txt`. Hardened backup/restore paths, cold SQLite integrity check, LAN read session revalidation and 51-case UAT. See `docs/EA272_RECOVERY_SECURITY.md`. No APK or independent acceptance.

# EA266 — Deployment safety & pilot support (synthetic pilot)

Start with `MULAI_EA266.txt`. Path-chain and owned-file guards, interrupted metadata preservation, metadata-only support report, 48-case web UAT template. See `docs/EA266_PILOT_HANDOFF.md`. No native build or independent acceptance.

# EA260 — Offline synchronization integrity & crash recovery (synthetic pilot)

Start with `MULAI_EA260.txt`. Exact ACK revalidation, sticky conflicts, stale retry protection, local hash check, idempotent pull, and Node SQLite process-exit probe. See `docs/EA260_OFFLINE_SYNC_INTEGRITY.md`. No APK or physical device acceptance.

# EA254 — Native build integrity & offline access (synthetic pilot)

Start with `MULAI_EA254.txt`. Stage extra-file guard, lock registry URL validation, copied lock revalidation, final offline activation/unlock clock checks, device handoff. See `docs/EA254_BUILD_AND_DEVICE_GATE.md`. No APK or physical printer acceptance.

# EA248 — Native customization, held drafts & receipt preview (synthetic pilot)

Start with `MULAI_EA248.txt`. Role-scoped native home, modifier limits and selection subtotal, held draft search, and illustrative receipt paper text preview. See `docs/EA248_NATIVE_DRAFT_RECEIPT.md` and `docs/qa_ea248/RESULTS.md`. APK, hardware printer and independent acceptance remain blocked.

# EA242 — Native checkout & bounded offline worklists (synthetic pilot)

Start with `MULAI_EA242.txt`. Adaptive checkout, exact-cash preview, authorized offline recipe and order search, bounded local worklists and queue diagnostics. See `docs/EA242_NATIVE_CHECKOUT_OPERATIONS.md` and `docs/qa_ea242/RESULTS.md`. APK and independent device acceptance remain blocked.

# EA236 — Native adaptive worklists & receipt history (synthetic pilot)

Start with `MULAI_EA236.txt`. Measured-width grid, waiter product cards, validated scoped receipt history and bounded queue diagnostics. See `docs/EA236_NATIVE_ADAPTIVE_RECEIPTS.md` and `docs/qa_ea236/RESULTS.md`. Native runtime and independent acceptance remain blocked.

# EA230 — Native operational worklists (synthetic pilot)

Start with `MULAI_EA230.txt`. Shared cashier search, waiter category/area filters, KDS station/status worklists and offline queue diagnostics. See `docs/EA230_NATIVE_WORKLISTS.md` and `docs/qa_ea230/RESULTS.md`. Native runtime and independent acceptance remain blocked.

# EA224 — Native shift readiness & recovery (synthetic pilot)

Start with `MULAI_EA224.txt`. Offline cash feedback and close readiness, local-seal distinction, exact-record recovery and full-body deadline for offline online requests. See `docs/EA224_NATIVE_SHIFT_RECOVERY.md` and `docs/qa_ea224/RESULTS.md`. Native build and independent acceptance remain blocked.

# EA218 — Native recovery and Android handoff (synthetic pilot)

Start with `MULAI_EA218.txt`. Shared JSON deadline, pending recovery protection, offline sync feedback and Android source-bound evidence. See `docs/EA218_NATIVE_RECOVERY.md` and `docs/qa_ea218/RESULTS.md`. APK and independent device acceptance remain blocked.

# EA212 — Loaded-data performance & read recovery (synthetic pilot)

Start with `MULAI_EA212.txt`. Default 25 rows for internal pageable tables, indexed search, precomputed sort keys, full loaded-filter CSV, and GET-only recovery for journal and shared list views. See `docs/EA212_PERFORMANCE_AND_RECOVERY.md` and `docs/qa_ea212/RESULTS.md`. Independent UAT remains open; no design freeze or APK.

# EA206 — Pilot safety & independent acceptance (synthetic pilot)

Start with `MULAI_EA206.txt`. Manual login by default on main launcher, explicit demo-only quick login, early credential scope validation, outlet-branded LAN entry with retry, 44-case independent UAT matrix and structural review CLI. See `docs/EA206_PILOT_GUIDE.md`, `docs/EA206_RELEASE_GATES.csv` and `docs/qa_ea206/RESULTS.md`. No production acceptance or APK.

# EA200 — Beta consolidation (synthetic pilot candidate)

Start with `MULAI_EA200.txt`. See `docs/EA200_PILOT_GUIDE.md`, `docs/EA200_UAT_MATRIX.csv`, `docs/EA200_REQUIREMENT_REVIEW.csv`, `docs/EA200_RELEASE_GATES.csv` and `docs/qa_ea200/RESULTS.md`. Profile-safe preflight, manual login for existing data, targeted requirement delta review and independent tester package. No production approval or native APK.

# EA196 — Management work queue (synthetic pilot)

Start with `MULAI_EA196.txt`. See `docs/EA196_WORK_QUEUE.md`, `docs/EA196_RELEASE_GATES.csv` and `docs/qa_ea196/RESULTS.md`. Approval filters, local table pagination and CSV coverage, inventory sort continuity, and scoped catalog view preference. No schema/API changes. Targeted refinement, not design freeze.

# EA190 — Management workspace & detail experience (synthetic pilot)

Start with `MULAI_EA190.txt`. See `docs/EA190_MANAGEMENT_EXPERIENCE.md`, `docs/EA190_RELEASE_GATES.csv` and `docs/qa_ea190/RESULTS.md`. Shared native drawers, keyboard navigation, contextual breadcrumbs and field-level validation summary. Targeted refinement only; no API/schema changes or production use.

# EA184 — Core workspace layout (synthetic pilot)

Start with `MULAI_EA184.txt`. See `docs/EA184_CORE_LAYOUT.md`, `docs/EA184_RELEASE_GATES.csv` and `docs/qa_ea184/RESULTS.md`. Targeted cashier layout, table search and area filters, checkout hierarchy, KDS load and contrast. No API/schema changes or production use.

# EA178 — Dashboard & hospitality refinement (synthetic pilot)

Start with `MULAI_EA178.txt`. See `docs/EA178_VISUAL_REFINEMENT.md`, `docs/EA178_RELEASE_GATES.csv` and `docs/qa_ea178/RESULTS.md`. Scoped asset coverage, chart scale, form feedback and customer menu refinement. No schema/API changes or production use.

# EA172 — Commercial visual consistency (synthetic pilot)

Start with `MULAI_EA172.txt`. See `docs/EA172_COMMERCIAL.md`, `docs/EA172_RELEASE_GATES.csv` and `docs/qa_ea172/RESULTS.md`. Shared visual tokens, table accessibility, Operations consistency and CSS cross-document motion opt-in. Direct navigation blocked in QA; synthetic pilot only.

# EA166 — Cashier and waiter usability (synthetic pilot)

Start with `MULAI_EA166.txt`. See `docs/EA166_WORKSPACE.md`, `docs/EA166_RELEASE_GATES.csv` and `docs/qa_ea166/RESULTS.md`. Checkout hierarchy, optional promotion controls, area filtering, repeat simple items and kitchen age summary. No new schema or production use.

# EA160 — Core POS workflow and pilot usability (synthetic pilot)

Start with `MULAI_EA160.txt`. See `docs/EA160_CORE_POS.md`, `docs/EA160_RELEASE_GATES.csv`, and `docs/qa_ea160/RESULTS.md`. Cashier inbox filters, persistent kitchen station selection, clean-profile menu and keyboard navigation. No new ledger/schema, no production use.

# EA154 — Reconciliation evidence and independent review (synthetic pilot)

Start with `MULAI_EA154.txt`. See `docs/EA154_RECONCILIATION_REVIEW.md`, `docs/EA154_RELEASE_GATES.csv` and `docs/qa_ea154/RESULTS.md`. Scoped immutable UTF-8 evidence, independent snapshot sign-off and treasury approval links. No bank period locking, generalized documents or production use. Restore the pre-upgrade snapshot for rollback.

# EA148 — Treasury movement and period reconciliation (synthetic pilot)

Start with `MULAI_EA148.txt`. See `docs/EA148_TREASURY_PERIOD.md`, `docs/EA148_RELEASE_GATES.csv` and `docs/qa_ea148/RESULTS.md`. Local bank-to-bank, fees and interest with independent approval; UTC dated statement snapshots and missing-book-entry detection. No bank API, evidence upload, or production use. Restore pre-upgrade snapshot for rollback.

# EA142 — Bank opening cutover, supplier payments and statement matching (synthetic pilot)

Start with `MULAI_EA142.txt`. See `docs/EA142_BANK_CUTOVER.md`, `docs/EA142_RELEASE_GATES.csv` and `docs/qa_ea142/RESULTS.md`. Approved opening bank balances, independent supplier payment from local bank book, exact reference CSV statement observations. No bank integration or full-period reconciliation. No production use; back up before upgrading.

# EA136 — Bank book & treasury reconciliation (synthetic pilot)

Start with `MULAI_EA136.txt`. See `docs/EA136_BANK_TREASURY.md`, `docs/EA136_RELEASE_GATES.csv` and `docs/qa_ea136/RESULTS.md`. Zero-balance local bank master, maker-checker cash-bank recording, book-to-GL reconciliation and manual statement observations. No real transfer, bank opening balances, attachment upload or production use. Do not downgrade data with BANK journals.

# EA130 — Supplier opening payable cutover (synthetic pilot)

Start with `MULAI_EA130.txt`. See `docs/EA130_SUPPLIER_CUTOVER.md`, `docs/EA130_RELEASE_GATES.csv` and `docs/qa_ea130/RESULTS.md`. Supports pristine outlet cash, inventory and documented supplier outstanding balances against capital. Bank and full historical cutover remain open.

# EA124 — Capital-only financial cutover (synthetic pilot)

Start with `MULAI_EA124.txt`. See `docs/EA124_FINANCIAL_CUTOVER.md`, `docs/EA124_RELEASE_GATES.csv` and `docs/qa_ea124/RESULTS.md`. Full balance migration remains partial; only opening treasury cash and owned stock against paid-in capital are supported.

# EA118 — Versioned tax and service charge (synthetic pilot)

Start with `MULAI_EA118.txt`. See `docs/EA118_VERSIONED_CHARGES.md`, `docs/EA118_RELEASE_GATES.csv`, and `docs/qa_ea118/RESULTS.md`. Full opening balance migration and production acceptance remain open.

# EA112 — Capital-funded opening inventory & shared receipt defaults (synthetic pilot)

Start with `MULAI_EA112.txt`. See `docs/EA112_OPENING_CONFIG.md`, `docs/EA112_RELEASE_GATES.csv`, `docs/qa_ea112/RESULTS.md`. Tax/service settings and full migration remain deferred.

# EA106 — Guided stock setup, operational readiness and local receipt presentation (synthetic only)

Start with `MULAI_EA106.txt`. See `docs/EA106_SETUP_RECEIPTS.md`, `docs/EA106_RELEASE_GATES.csv` and `docs/qa_ea106/RESULTS.md`. Existing EA100 setup remains supported. Run `VERIFY_TAVORA.cmd`. No production or APK claim.

# EA100 — Clean restaurant self-order pilot milestone (synthetic only)

Start with `MULAI_EA100.txt`. See `docs/EA100_PILOT.md`, `docs/EA100_RELEASE_GATES.csv` and `docs/qa_ea100/RESULTS.md`. Clean self-order requires explicit opt-in and isolated LAN. Run `VERIFY_TAVORA.cmd`. No production or APK claim.

# EA94 — Clean restaurant onboarding, CSV imports and QR export (synthetic closed pilot)

Start with `MULAI_EA94.txt`. See `docs/EA94_CLEAN_ONBOARDING.md` and `docs/qa_ea94/RESULTS.md`. Empty profile is optional; demo preserved. No production or native acceptance claim.

# EA88 — Restaurant logo, menu configuration and table QR (synthetic closed pilot)

Start with `MULAI_EA88.txt`. See `docs/EA88_MENU_SETUP.md` and `docs/qa_ea88/RESULTS.md`. Run `VERIFY_TAVORA.cmd` before using this source. No APK or production claim.

# EA82 — Restaurant branding and guided setup (synthetic closed pilot)

Start with `MULAI_EA82.txt`. See `docs/EA82_BRANDING_AND_SETUP.md` and `docs/qa_ea82/RESULTS.md`. Run `VERIFY_TAVORA.cmd` before using the distributed source. No APK or production claim.

# EA76 — Outlet configuration and cold backup (synthetic closed pilot)

Start with `MULAI_EA76.txt`. Owner/manager may edit the outlet display name with optimistic version checking, replay-safe commands and audit. `BACKUP_TAVORA.cmd` creates a verified cold backup of a complete synthetic beta directory and restores into a new directory. See `docs/EA76_RELEASE_READINESS.md` and `docs/qa_ea76/`. Android remains NOT_BUILT; no production GO.

# EA70 — Workflow recovery and outlet context (local closed pilot)

Start with `MULAI_EA70.txt`. Menu retry and stale-cart confirmation, public outlet display name, Back Office read retry and status filters, waiter search/status during active polling. See `docs/EA70_WORKFLOW_RECOVERY.md` and `docs/qa_ea70/`. Synthetic local only; not a production or native release.

# EA64 — Interactive analytics and cashier queue refinement (local closed pilot)

Start with `MULAI_EA64.txt`. Owner dashboard overview, daily average metric and navigation, table density preference and cashier bill sorting/filtered total. See `docs/EA64_WORKSPACE_EXPERIENCE.md` and `docs/qa_ea64/` for the scope and measured QA. Synthetic local pilot, not native or production acceptance.

# EA58 — Hospitality workspace visual refinement (local closed pilot)

Start with `MULAI_EA58.txt`. Customer card/list preference, editorial hospitality palette, owner-only management surfaces and operations status-first treatment. See `docs/EA58_VISUAL_REFINEMENT.md` and `docs/qa_ea58/` for actual QA. No native or production claim. Historical notes below.

# EA52 — Operational refinement (local closed pilot)

Start with `MULAI_EA52.txt`. Daily analytics/CSV, stock triage, kitchen age filters, receipt refresh continuity and tender validation. See `docs/EA52_OPERATIONAL_REFINEMENT.md` and `docs/qa_ea52/`. Synthetic local pilot; native and production gates remain open. Historical notes below.

# EA46 — Workspace refinement batch (local pilot)

Targeted back-office catalog coverage, POS SKU/receipt search, customer filtering and keyboard continuity. See `MULAI_EA46.txt`, `docs/EA46_WORKSPACE_REFINEMENT.md`, and `docs/qa_ea46/` for scope and results. No production or native device acceptance claim.

# EA40 — Consolidated closed pilot

Start with `MULAI_EA40.txt`. Verify the clean source using `VERIFY_TAVORA.cmd`; then `CHECK_TAVORA.cmd` and `START_TAVORA.cmd`. The optional Android readiness command reports two isolated QA profiles; no APK is included. See `docs/EA40_TESTER_GUIDE.md` and `docs/EA40_TESTER_MATRIX.csv`. Synthetic local use only; production NO-GO. The sections below are historical.

# EA37 — Persistent customer session & order recovery

See `MULAI_EA37.txt` and `docs/EA37_LAN_RECOVERY.md`. LAN sessions and order ownership survive ordinary database restart within the original eight-hour TTL. Synthetic HTTP pilot only; existing EA35/EA36 volatile sessions cannot migrate.

# EA36 — Windows launch & recovery readiness

Start with `MULAI_EA36.txt`. Double-click `START_TAVORA.cmd` or run `CHECK_TAVORA.cmd` for read-only preflight. Node 22.x >=22.13, no npm install for the synthetic web demo. Windows host execution remains NOT_RUN. See `docs/EA36_WINDOWS_LAUNCH.md`.

# EA35 — Customer LAN pilot (synthetic only)

See `MULAI_EA35.txt` and `docs/EA35_CUSTOMER_LAN.md`. Opt in with `RUN_CUSTOMER_LAN_DEMO.cmd PRIVATE_IPV4`; customer on port 4311, staff on loopback 4310. Default remains local. HTTP not encrypted; private controlled network only.

## Latest local beta: EA24
See [EA24 quick start](MULAI_EA24.txt) and [workspace design notes](docs/EA24_WORKSPACE_DESIGN.md). Run `RUN_BETA_LIVE_DEMO.cmd` (PowerShell: `./RUN_BETA_LIVE_DEMO.cmd`) for synthetic local testing only.

# EA14 — Interaction refinement
Use `./RUN_BETA_PREMIUM_DEMO.cmd` in PowerShell (or `.\RUN_BETA_PREMIUM_DEMO.cmd`). See `MULAI_EA14.txt` and [EA14 interaction guide](docs/EA14_INTERACTION_SYSTEM.md). Local synthetic demo only.

# EA13 — Rich Content & Product Experience
Start ` .\RUN_BETA_PREMIUM_DEMO.cmd` (without leading space) in PowerShell. See [EA13 guide](docs/EA13_RICH_CONTENT.md) and `MULAI_EA13.txt`. Local synthetic demo only.

# EA11 — Commercial Interaction
Use ` .\RUN_BETA_COMMERCIAL_DEMO.cmd` (without leading space) in PowerShell; see [EA11 guide](docs/EA11_COMMERCIAL_INTERACTION.md). Local synthetic beta only.

# TAVORA BETA 0.1 WEB — Early Access 10
Fresh commercial demo on Windows PowerShell: `.\RUN_BETA_COMMERCIAL_DEMO.cmd`; then open http://127.0.0.1:4310/owner. See `MULAI_EA10.txt` and `docs/EA10_COMMERCIAL_WORKSPACE.md`. Existing demo modes and databases remain separate. Synthetic local only.

# EA08 — Local workspace polish

See [EA08 workspace polish](docs/EA08_WORKSPACE_POLISH.md). Optional `RUN_BETA_DEMO.cmd` enables synthetic local role picker. Standard launcher remains manual. Critical tests 68/68, owner DOM 110/110, login UI 2/2, KDS fixture 3/3, customer browser 4/4. No native/production acceptance.

# TAVORA Beta 0.1 Web — Early Access 02

Start with `MULAI_BETA.txt`. PowerShell: `.\RUN_BETA_LOCAL.cmd`. Node >=22.13 with SQLite (QA baseline 22.16). Customer menu: http://127.0.0.1:4310/customer. Local synthetic only. Existing database update and limitations: [EA02 guide](docs/BETA_EARLY_ACCESS_02.md). Older version notes below are historical.

# TAVORA BETA 0.1 WEB — EARLY ACCESS 01 (synthetic local preview)

Start with `MULAI_BETA.txt`, then `RUN_BETA_LOCAL.cmd` (Node 22.x >=22.13). No npm install. First verify Windows smoke on host before sharing with testers. Existing beta data can be used explicitly from a separate folder; see [update and backup](docs/BETA_EARLY_ACCESS_01.md). Never use real transactions or expose on LAN/internet. Android remains blocked.

# TAVORA BETA 0.1 WEB — EARLY ACCESS CANDIDATE (PREP 04)

Start with `MULAI_BETA.txt`. Node.js 22.x >=22.13, then `RUN_BETA_LOCAL.cmd`, open http://127.0.0.1:4310/beta. No npm install for local web. Closed synthetic testing only. Read [tester guide](docs/BETA_01_TESTER_GUIDE.md) and [QA evidence](docs/BETA_PREP04_CRITICAL_QA.md). Android and real-money release are not ready. Host Windows smoke required before broader tester distribution.

# TAVORA BETA 0.1 — PREP 03 (LOCAL PREVIEW)

Run `RUN_BETA_LOCAL.cmd` with Node.js 22.x >=22.13; open http://127.0.0.1:4310/beta. Browser receipt copies now support 58/80 mm layouts through the operating system print dialog. See [printer and Android handoff](docs/BETA_PREP03_HARDWARE_ANDROID.md). APK remains blocked; physical printer not verified. Closed synthetic web preview only, no real money or public network.

# TAVORA BETA 0.1 — PREP 02 (LOCAL PREVIEW)

Run `RUN_BETA_LOCAL.cmd` with Node.js 22.x >=22.13, then open http://127.0.0.1:4310/beta. Operational usability improvements and evidence: [PREP 02 guide](docs/BETA_PREP02_UI_UX.md). Synthetic local web preview only; no APK or production use.

# TAVORA BETA 0.1 — PREP 01 (LOCAL PREVIEW)

For a synthetic browser preview, run `RUN_BETA_LOCAL.cmd` (Node 22.x >=22.13 only), then open http://127.0.0.1:4310/beta. This provisions a separate `demo-data/beta-local` database once and retains it on restart. Read [quick start](docs/BETA_PREP01_LOCAL_PREVIEW.md). No APK, no actual merchant data or payments, no production deployment. Older DEV instructions below are retained for engineering only.

# DEV 0.92.4 increment 3 — Drawer Operating Expenses (PARTIAL)
Use `RUN_DRAWER_EXPENSE_QA.cmd`. Strict shared shift expense approval, reference-only evidence, operating expense journal and net handover. See [guide](docs/DRAWER_EXPENSE_DEV_0924_INC3.md). No real cash, no downgrade.

# DEV 0.92.4 increment 2 — Active Drawer Refund (PARTIAL)
See docs/DRAWER_REFUND_DEV_0924_INC2.md. Run RUN_DRAWER_REFUND_QA.cmd. Strict active shift, independent approval, source-bound refund, net handover. Synthetic only. Do not downgrade.

# DEV 0.92.4 increment 1 — Shared drawer cash transfer (PARTIAL)
See docs/DRAWER_TRANSFER_DEV_0924.md. New owner/manager verified transfer in strict handover shift, API and owner form. Synthetic only; no downgrade after transfers. QA runner RUN_DRAWER_TRANSFER_QA.cmd.

# DEV 0.92.3 increment 6 — Dedicated Offline Hold & Recall (PARTIAL)
One active cart plus 20 named held drafts, atomic hold/recall, stale revision guards, confirmed discard and shift-close guard. Run `RUN_HOLD_RECALL_QA.cmd`; see [guide](docs/HOLD_RECALL_DEV_09236.md) and [QA](docs/QA_RESULTS_09236.json). Native device and shared cashier remain unverified. Production NO-GO.

# DEV 0.92.3 increment 5 — Durable Dedicated Cashier Draft (PARTIAL)
Persistent per-stream SQLite cart, revision CAS, atomic draft-to-order handoff and shift-close guard. Run `RUN_CASHIER_DRAFT_QA.cmd`; see [guide](docs/CASHIER_DRAFT_DEV_09235.md) and [QA](docs/QA_RESULTS_09235.json). Shared cashier draft and named hold/recall remain pending. No native build or device evidence. Production NO-GO.

# DEV 0.92.3 increment 3 — Combined Cash Checkout (PARTIAL)
Pay 2–8 served orders atomically with one cash input; separate original settlement, journal and receipt per order. Run `RUN_MERGE_BILL_QA.cmd`; see [guide](docs/MERGE_BILL_DEV_09233.md) and [QA](docs/QA_RESULTS_09233.json). Not permanent open-order merge. No batch refund, digital/member/voucher, native UI or device evidence. Production NO-GO.

# DEV 0.92.3 increment 2 — Cash Split Bill (PARTIAL)
Cash split allocation and atomic parent settlement, 2–8 groups API / 2 groups web. Run `RUN_SPLIT_BILL_QA.cmd`; see [guide](docs/SPLIT_BILL_DEV_09232.md). 956/956 full TAP PASS, 139/139 focused, core typecheck PASS. No sequential partial payments, split refunds, browser interaction or native build. Production NO-GO.

# DEV 0.92.3 — Integrated POS Table Move (PARTIAL)
Served unpaid table move via scoped HTTP API and operational web screen; no schema change. Run `RUN_TABLE_MOVE_QA.cmd`. See [guide](docs/TABLE_MOVE_DEV_0923.md). 200/200 focused tests, core typecheck PASS; full regression interrupted. Native APK and formal acceptance remain blocked. Runtime package metadata remains 0.90.27.

# DEV 0.92.1 — Android Environment Recovery (PARTIAL)
Run `RUN_ANDROID_BETA_PREFLIGHT.cmd` on Windows for both QA profiles and a registry probe. Read [Android environment recovery](docs/ANDROID_ENVIRONMENT_RECOVERY_DEV_0921.md). Runtime remains 0.90.27. 59/59 focused tests passed; full regression not rerun. Both native profiles BLOCKED; no APK, no device acceptance.

# DEV 0.91 — Feature Parity & Gap Audit (NO-GO)
Audit-only checkpoint, unchanged runtime DEV 0.90.27. Start with [audit summary](docs/FEATURE_PARITY_DEV_091.md), [release gates](docs/RELEASE_GATES_091.md), [requirement register](docs/REQUIREMENT_AUDIT_091.csv) and [acceptance register](docs/ACCEPTANCE_AUDIT_091.csv). Fresh Node regression 936/936 PASS; formal acceptance 0/186 executed.

# DEV 0.90.27 — Refund Workspace & Credit Note (PARTIAL)

936/936 full Node regression PASS; 117/117 focused PASS; 109/109 Chromium DOM fixture PASS; core typecheck PASS. Unified back-office refund list, exact eligibility/detail, independent decision, same-tab explicit recovery and approved-only internal credit note. Run `RUN_REFUND_WORKSPACE_QA.cmd` and see [guide](docs/REFUND_WORKSPACE_DEV_09027.md), [current QA](docs/QA_RESULTS_09027.json). No APK, native refund or real payout. All 186 formal acceptance NOT_RUN. Production NO-GO. Earlier evidence historical.

# DEV 0.90.26 — Mixed Tender & Allocation (PARTIAL)

935/935 full Node regression PASS; 156/156 focused PASS; 23/23 payment tests PASS (7 new mixed scenarios); core typecheck PASS. Mixed cash + simulated digital in isolated Payment Lab only. Cash net and clearing reconcile separately; exact retry and atomic sale posting. Run `RUN_MIXED_TENDER_QA.cmd`. See [guide](docs/MIXED_TENDER_DEV_09026.md) and [current QA](docs/QA_RESULTS_09026.json). No native mixed checkout, real provider or mixed refund. All formal device and production acceptance remain open. Earlier entries historical.

# DEV 0.90.25 — Cash Treasury Refund (PARTIAL)

Final regression 928/928 PASS; focused 105/105 PASS; migration 5/5 PASS; core typecheck PASS.

Cash shared sale refund after remittance/final handover: full/partial amount, independent approval, immutable reversal and treasury reconciliation. API only, synthetic. Run `RUN_CASH_REFUND_QA.cmd`; see [guide](docs/CASH_REFUND_DEV_09025.md) and [QA](docs/QA_RESULTS_09025.json). Mixed payment, refund UI, native acceptance, physical cash and production remain NO-GO. Earlier entries historical.

# DEV 0.90.24 — Durable Waiter Draft & Transaction Recovery (PARTIAL)

917/917 full Node regression; 84/84 focused (11 new, including actual SQLite rollback and HTTP lost-response replay). Waiter draft is locally persisted and atomically transferred to pending command; committed draft restoration across DB reopen proven in Node. Shared-online remains online-only for dispatch. Native framework/Android build blocked, no device proof. Run `RUN_NATIVE_DRAFT_QA.cmd`. See [guide](docs/NATIVE_DRAFT_DEV_09024.md) and [current QA](docs/QA_RESULTS_09024.json). All 186 formal acceptance NOT_RUN, production NO-GO. Prior QA entries historical.

# DEV 0.90.23 — Foreground KDS Polling & Synchronization (PARTIAL)

73/73 focused, 12 new polling tests including HTTP/SQLite workflow; full regression incomplete (569 PASS observed); Android blocked. KDS/service 3s, waiter/cashier 5s after request completion; manual checkout. Run `RUN_NATIVE_POLLING_QA.cmd`. See [guide](docs/NATIVE_POLLING_DEV_09023.md) and [current QA](docs/QA_RESULTS_09023.json). Prior QA entries historical. Production NO-GO.

# DEV 0.90.22 — Native Receipt Detail & Supervisor Void (PARTIAL)

61/61 focused Node tests (8 new), 76 TS/TSX parsed, core typecheck PASS; broader regression interrupted after 828 passed, zero failures observed, no final summary. Native receipt detail uses a scoped immutable cash settlement, with line items and COPY share sheet (not physical print). Supervisor-only native void uses durable command/recovery and server authority checks. Build still blocked by lockfile/SDK/ADB; 186 formal acceptance NOT_RUN; production NO-GO. See [guide](docs/NATIVE_RECEIPT_VOID_DEV_09022.md). Run `RUN_NATIVE_RECEIPT_VOID_QA.cmd`.

# DEV 0.90.21 — Standalone Android Shared QA (PARTIAL)

New bundled synthetic shared-online QA profile, separate from dedicated offline QA. See [build guide](docs/NATIVE_SHARED_BUILD_DEV_09021.md). 75/75 focused tests; full regression interrupted, no APK. Start with `RUN_ANDROID_SHARED_ACCEPTANCE.cmd inspect` on Windows. Prior QA figures below are historical. Production NO-GO.

# DEV 0.90.20 — Native Commerce & Feature Parity (PARTIAL)

883/883 Node backend/tooling regression, 8/8 new commerce tests (5 helper, 3 HTTP/SQLite), 103/103 owner fixture DOM, 12/12 operational DOM+HTTP bridge. 73 TS/TSX files parsed; 97 staged files. Browser/backend before final native-only inline error placement; static rerun. Shared online native waiter supports variant/modifier and cart; checkout supports member lookup/voucher quote with order/version/epoch/refresh binding, expectedTotal and strict response checks. Profile v10 unchanged. Actual framework typecheck, APK and physical device blocked by lockfile/SDK/ADB; registry EAI_AGAIN. 28 requirements source-reviewed, 87 formal scenario mappings updated; 186/186 NOT_RUN, 14 offline and 15 shared device cases NOT_RUN. NO-GO. See docs/NATIVE_COMMERCE_DEV_09020.md.

Earlier entries below are historical.

# DEV 0.90.19 — Signed Offline PIN Authorization & Build Recovery (PARTIAL)

Final QA: 875/875 backend and tooling, 46/46 focused (8 new), 103/103 owner DOM and 12/12 operational DOM + HTTP bridge (web before final POST-only/native text change). 72 TS/TSX parsed and 96 staged files; native framework typecheck and APK BLOCKED.

New server-signed PIN access lease scoped to dedicated CASH lane, catalog and registered device key; signature verification and separate issuer pin in native source. Re-activate older unsigned PIN permits online; preserve local DB, keys and outbox. Profile v10 unchanged. `RUN_OFFLINE_LEASE_QA.cmd` runs 46 focused tests; see [guide](docs/OFFLINE_SIGNED_LEASE_DEV_09019.md). APK blocked by lockfile/SDK/ADB; actual bootstrap timed out and DNS EAI_AGAIN. All 14 device and 186 product acceptance NOT_RUN; NO-GO. Prior entries below are historical.

# DEV 0.90.18 — Native Build Recovery & Security Hardening (PARTIAL)

867/867 backend and tooling; 103/103 owner DOM; 12/12 operational DOM + HTTP bridge; 38/38 focused security/build tests (9 new). Unified profile v10 unchanged. New immutable access snapshots, fail-closed vault checkpoint, key precheck before operations, exact-manifest lock import, installed APK hash verification. Run `RUN_NATIVE_SECURITY_QA.cmd` and see [guide](docs/NATIVE_SECURITY_BUILD_DEV_09018.md). Build attempt BLOCKED: missing lockfile, registry EAI_AGAIN, SDK/ADB missing. No APK or device acceptance. All 186 formal product acceptance NOT_RUN; NO-GO. Older release instructions below are historical.

# DEV 0.90.16 — Device QA & Offline Authentication Hardening (PARTIAL)

Local-only PIN restart access for a previously activated dedicated terminal; bounded by original online session (max 8 hours), persistent five-attempt lockout, secure-storage checkpoint and separate online login for synchronization. Unified v10 unchanged. Run `RUN_NATIVE_OFFLINE_ACCESS_QA.cmd`; [guide and device QA](docs/NATIVE_OFFLINE_ACCESS_DEV_09016.md). Backend 849/849; owner DOM 103/103; operational DOM + HTTP bridge 12/12. Actual mobile runtime/build NOT_RUN/BLOCKED. All 186 product acceptance NOT_RUN; NO-GO. Historical entries below describe prior releases.

# DEV 0.90.15 — Native Offline Adapter & Build Readiness (PARTIAL)

Full backend 838/838; new native adapter protocol 9/9; owner fixture DOM 103/103; operational DOM + HTTP bridge 7/12 completed, 5 incomplete. Native platform dependencies and actual Android/iOS tests BLOCKED/NOT_RUN. Unified server profile v10 unchanged. Run `RUN_NATIVE_OFFLINE_QA.cmd` for tests, `RUN_UNIFIED_LAB.cmd` + `RUN_OPS_DEMO_SETUP.cmd` + `RUN_OFFLINE_MOBILE_DEMO_SETUP.cmd` for dedicated synthetic terminal, then `SETUP_ANDROID_ISOLATED.cmd` and `RUN_ANDROID_OFFLINE.cmd emulator|usb` on configured Windows. Read [native offline guide](docs/NATIVE_OFFLINE_DEV_09015.md) and [device QA](docs/NATIVE_OFFLINE_DEVICE_QA_09015.md). Live online login required before offline; no PIN/restart offline auth. All 186 product acceptance NOT_RUN. Production NO-GO. Historical entries below describe their own releases.

# DEV 0.90.14 — Offline Shift & Migration (PARTIAL)

Final backend QA: 829/829; owner fixture DOM 103/103; operational DOM + HTTP bridge 12/12 (before final audit replay refinement). Six new backend tests: five offline shift, one v9 migration. All 186 product acceptance remain NOT_RUN. New profile v10; use `RUN_UNIFIED_MIGRATE.cmd SNAPSHOT NEW_DEST` for exact v9 snapshots only. One shift per explicit `shiftMode: SINGLE` grant, basic Node SQLite only. See [guide](docs/OFFLINE_SHIFT_DEV_09014.md). `RUN_OFFLINE_SHIFT_QA.cmd` executes shift and migration suites. Native offline storage, signing keys and mobile runtime still not integrated. Historical release entries below are historical, not current instructions.

# DEV 0.90.13 — Offline Stock Allocation & Migration Readiness (PARTIAL)

Final QA: 823/823 backend, 101/101 owner fixture DOM, 12/12 operational DOM + HTTP bridge. Six new allocation and four migration tests. Independent v8 runtime migration smoke passed. All 186 product acceptance NOT_RUN.

Unified profile v9. Optional stock allocation per new FROZEN_RECIPE grant protects quantities locally (basic Node SQLite) and on server; unused quota released only after verified seal. Owner stock shows allocated and free quantities. Copy-only v8 → v9 migration from verified snapshot: `RUN_UNIFIED_MIGRATE.cmd SNAPSHOT NEW_DEST`. Use `RUN_OFFLINE_ALLOCATION_QA.cmd`. Read [guide](docs/OFFLINE_ALLOCATION_MIGRATION_DEV_09013.md) before migrating. Offline shift and native integration remain open.

# DEV 0.90.12 — Offline Financial & Inventory Reconciliation (PARTIAL)

Final QA: 813/813 backend (32 targeted offline including 9 new), 100/100 owner fixture DOM, 12/12 operational DOM + HTTP bridge. Native build and all 186 product acceptance NOT_RUN.

Fresh unified profile v8; no v7 migration. Opt-in strict offline grant `inventoryMode: FROZEN_RECIPE` freezes recipe versions, restricts selections in the basic Node local engine, and atomically posts inventory consumption + COGS + cash revenue at ingestion. Legacy lanes still revenue-only (unknown cost). See [guide](docs/OFFLINE_INVENTORY_DEV_09012.md). Run `RUN_OFFLINE_INVENTORY_QA.cmd`. No native offline adapter or stock reservation.

# DEV 0.90.11 — Offline Exception & Native Integration (PARTIAL)

Final QA: 804/804 backend (23/23 targeted offline, 6 new), 99/99 owner fixture DOM, 12/12 operational DOM + real HTTP bridge. Native/production acceptance not run.

Fresh unified profile v7; no migration from v6. Basic Node SQLite unpaid order cancellation, signed rejected-paid evidence, scoped review notes, and exact-ingestion seal/retirement guards. `RUN_OFFLINE_EXCEPTION_QA.cmd` runs 23 cases. Owner `/owner/offline-exceptions`. No native build, no forced financial correction or evidence deletion. See [guide](docs/OFFLINE_EXCEPTION_DEV_09011.md).

# DEV 0.90.10 — Offline Lane Lifecycle (PARTIAL)

Fresh unified profile v6; no automatic migration from v5. Local basic Node SQLite count/amount reservation and immutable signed seal, server-side matching, duplicate-safe ingestion, manager retirement after exact remittance. Run `RUN_OFFLINE_LIFECYCLE_QA.cmd` (17 focused cases). See [guide](docs/OFFLINE_LIFECYCLE_DEV_09010.md). No native build or secure offline authentication yet.

# DEV 0.90.9 — Offline Cash Ledger Integration (PARTIAL)

Fresh unified profile v5; **no migration from v4**. Dedicated CASH terminal, immutable catalog-pinned bounded grant, signed local outbox ingestion and double-entry posting in one SQLite transaction, separate `OFFLINE_DRAWER`, exact cash handover and owner `/owner/offline-sales`. Run `RUN_OFFLINE_LEDGER_QA.cmd` for the self-contained Node SQLite/HTTP demo and 11 focused tests. Native transport to this endpoint, offline shift/COGS, secure credentials, real devices and all product acceptance remain open. See [offline ledger guide](docs/OFFLINE_LEDGER_DEV_0909.md).

# DEV 0.90.8 — Native Offline & Integration Hardening (PARTIAL)

Fresh unified profile v4; **no migration from v3**. Explicit native command reconciliation: original device requests review; independent owner/manager fences only uncommitted IDs; original device checks status before clearing the durable journal. `RUN_NATIVE_RECOVERY_REVIEW.cmd list` and `approve PATH UUID "reason"` use synthetic owner credentials. `RUN_NATIVE_UNIFIED_QA.cmd` 18/18; full backend 781/781, owner DOM 93/93, operational DOM + HTTP bridge 12/12. No new offline sale mode, native APK, or product acceptance. See [recovery guide](docs/NATIVE_DEV_0908.md).

# DEV 0.90.7 — Native Integration & Acceptance Preparation (PARTIAL)

New development-only React Native unified workspace. Start `RUN_UNIFIED_LAB.cmd`, then `RUN_OPS_DEMO_SETUP.cmd`; run `SETUP_ANDROID_ISOLATED.cmd` and `RUN_ANDROID_UNIFIED.cmd emulator|usb` on configured Windows Android environment. `RUN_NATIVE_UNIFIED_QA.cmd` runs 11 pure transport + Node SQLite/HTTP scenarios. 774/774 backend, 93/93 owner fixture DOM, 12/12 operational DOM + HTTP bridge. Native framework build and actual devices remain untested. See [native guide](docs/NATIVE_DEV_0907.md) and [P0 acceptance preparation](docs/P0_ACCEPTANCE_PREPARATION_0907.csv).

# DEV 0.90.6 — Financial Exception Resolution (PARTIAL)

Fresh unified profile v3, no v2 migration. Run `RUN_UNIFIED_LAB.cmd`, then `RUN_OPS_DEMO_SETUP.cmd`. Owner activates `/owner/shifts` then `/owner/handovers` **before first shift**; submit and review physical handover using two distinct accounts. `RUN_HANDOVER_QA.cmd` runs the focused HTTP suite. See [guide](docs/HANDOVER_DEV_0906.md) and `docs/QA_RESULTS.json`. No production/native acceptance.

# DEV 0.90.5 — Administration & Financial Controls (PARTIAL)

Run `RUN_UNIFIED_LAB.cmd`, then `RUN_OPS_DEMO_SETUP.cmd` in a second terminal. Owner: `/owner/users`, `/owner/devices`, `/owner/audit` on port 4310. Supervisor void and cashier receipt detail added. `RUN_ADMIN_QA.cmd` targets 11 new HTTP scenarios. 754/754 full backend, 90/90 owner fixture DOM, 3/3 focused operational fixture DOM; full operational HTTP bridge interrupted after 7/12 passed. See [guide](docs/ADMIN_DEV_0905.md). Fresh synthetic DB recommended; v2 additive schema upgrade not specifically tested. No production or native acceptance.

# DEV 0.90.4 — Operational Controls (PARTIAL)

Run on a fresh unified profile v2: `RUN_UNIFIED_LAB.cmd`, `RUN_OPS_DEMO_SETUP.cmd`; owner `/owner/shifts` enables shift controls, cashier `/ops/shifts` opens/counts/closes, owner reviews variance and confirms per-receipt cash remittance. `RUN_SHIFT_QA.cmd` targets shift tests. 743 backend, 82 owner fixture DOM, 11 operational DOM+HTTP bridge; all 186 acceptance NOT_RUN. Existing profile v1 is refused; do not migrate manually. See [Operational Controls guide](docs/OPS_DEV_0904.md). No real funds or native deployment.

# DEV 0.90.3 — Operational Hardening (PARTIAL)

Run `RUN_UNIFIED_LAB.cmd` and `RUN_OPS_DEMO_SETUP.cmd`; open `/ops` on port 4310. Polling, optional member/voucher checkout, scoped receipt history and localStorage command recovery with Web Locks. 734 backend, 79 owner fixture DOM, 10 operational DOM + HTTP bridge scenarios; direct browser and native QA remain unverified. See [operational guide](docs/OPS_DEV_0903.md).

# DEV 0.90 — Full System QA & Integration (PARTIAL)

Run `RUN_UNIFIED_QA.cmd` (nine isolated integration scenarios) or `RUN_UNIFIED_LAB.cmd` (port 4310) and `RUN_UNIFIED_OPERATOR.cmd plans`. One synthetic SQLite database integrates SaaS provisioning with shared cash operations. No npm install for lab. Full regression 717 backend, 69 fixture DOM. All 186 acceptance tests NOT_RUN. Read [Unified guide](docs/UNIFIED_DEV_090.md) and [requirement audit](docs/REQUIREMENT_AUDIT_090.csv). Older labs remain separate.

# DEV 0.85 — Commercial SaaS (PARTIAL)

Run `RUN_SAAS_LAB.cmd`, then `RUN_SAAS_DEMO.cmd` in a second terminal. `RUN_SAAS_OPERATOR.cmd plans|merchants|billing` for operator queries. Isolated loopback control plane at port 4309, synthetic merchant provisioning, 14-day trial, simulated renewal, suspension/resume and atomic active-resource quotas. Entitlements are metadata only; no operational tenant provisioning, real billing or operator browser UI. See [SaaS guide](docs/SAAS_DEV_085.md). 708 backend/HTTP and 69 previous fixture DOM tests. All production/native acceptance gates remain open.

# DEV 0.80.1 — Payment & Hardware Completion (PARTIAL)

Run `RUN_PAYMENT_LAB.cmd`, then `RUN_PAYMENT_DEMO.cmd` in another terminal. See [Payment Lab guide](docs/PAYMENT_DEV_0801.md). Synthetic digital gateway only, no QRIS or real money. Read-only intent/review pages at `/owner/payment-intents` and `/owner/payment-reviews`. No external dependency installation for lab. Existing hardware and native gates remain.

# DEV 0.80 — Hardware & Integration (PARTIAL)

Run `RUN_PROMOTION_LAB.cmd`, `RUN_PROMOTION_DEMO.cmd`, `RUN_PRINTER_SIMULATOR.cmd` and `RUN_PRINTER_WORKER.cmd` in the order documented in [Hardware guide](docs/HARDWARE_DEV_080.md). One-shot authenticated kitchen worker, actual loopback TCP simulator, ASCII ESC/POS and receipt formatter. No physical printer or native build claim. No npm install needed for lab. Full QA: 676 backend / 66 fixture DOM.

# TAVORA DEV 0.70.1 — Promotion & Loyalty Completion (PARTIAL)
Synthetic local development only.

Run `RUN_PROMOTION_LAB.cmd`, then `RUN_PROMOTION_DEMO.cmd` in a separate terminal. Open http://127.0.0.1:4308/owner/vouchers; owner login is in `demo-data/promotion-lab/LOCAL_CREDENTIALS.json` (never share). No npm install needed for lab. 659 backend/HTTP tests, 66 fixture DOM tests; no native build. Voucher rule creation/disable, quote and atomic discounted settlement, net loyalty earning. No monetary redemption or digital menu. See [guide](docs/PROMOTION_DEV_0701.md).

# TAVORA DEV 0.70 — Customer & Growth (PARTIAL)
Synthetic local development only. No production data or payments.

**DEV 0.70:** opt-in pseudonymous outlet membership, non-redeemable points from paid shared cash sales, member history and deactivation. Run `RUN_GROWTH_LAB.cmd` (port 4308), then `RUN_GROWTH_DEMO.cmd` in another terminal. Open http://127.0.0.1:4308/owner/members and log in using the owner account from `demo-data/growth-lab/LOCAL_CREDENTIALS.json`. Use a separate synthetic profile; do not run Owner Lab on the same port. 645/645 backend tests; 59/59 mocked DOM tests. No real customer data, redemption, vouchers, promotions, native cashier membership, or production integration. See [Growth guide](docs/GROWTH_DEV_070.md).

**DEV 0.60.1:** same dependency-free Owner Lab, now multi-line purchase orders, base recipe editor, menu item editor, transfer dispatch/receipt, stock opname maker-checker, invoice and payment request forms, journal period filtering and CSV export of loaded filtered rows. Use the same `RUN_OWNER_LAB.cmd` and `RUN_OWNER_DEMO.cmd` on a fresh synthetic directory. See [DEV 0.60.1 guide](docs/OWNER_DEV_0601.md). 631/631 Node tests and 51/51 injected Chromium DOM tests (not live browser HTTP). XLSX, full catalog editor, true period financial reports, cross-refresh command recovery, native/Next.js and production gates remain open.

**DEV 0.60 (historical):** runnable dependency-free Back Office Lab, separate from the Next.js production source. Start `RUN_OWNER_LAB.cmd`, optionally run `RUN_OWNER_DEMO.cmd` in another terminal, then open **http://127.0.0.1:4308/owner**. Log in with the `owner` or `finance`/`buyer`/`inventoryStaff` synthetic account from `demo-data/owner-lab/LOCAL_CREDENTIALS.json` (never share). Browser session persists in sessionStorage across page navigation/refresh, with server-side authorization. Fourteen main pages, stock creation, single-line PO submission, PO detail/review/receiving, expense submission, approval center and financial reports. See [Owner Lab guide](docs/OWNER_DEV_060.md). Desktop HTTP tests and injected DOM checks are distinct; actual browser HTTP navigation was blocked in the authoring environment. Not production-ready. 



**DEV 0.50.1:** shared fully-served cash settlement, historical quote validation, drawer remittance, supplier payment maker-checker, provisional cumulative operating result and balance sheet. Run `RUN_FINANCE_COMPLETION_LAB.cmd` and `RUN_FINANCE_COMPLETION_DEMO.cmd` in separate terminals (port 4307). 611 desktop tests. Fresh synthetic profile only; no native/production integration or accounting sign-off. See [Financial completion guide](docs/FINANCE_DEV_0501.md).

**DEV 0.50 (historical):** isolated finance profile, fixed chart of accounts, double-entry journal, expense maker/checker, receipt accrual, net receipt invoice matching, partial supplier settlement, stock valuation postings, cash flow and cumulative trial balance. `RUN_FINANCE_LAB.cmd`, then `RUN_FINANCE_DEMO.cmd` in a second terminal. Port 4306. 586 desktop tests. Not a full accounting or sales ledger; no production/native UI, tax accounting, or actual payment transfer. See [Finance guide](docs/FINANCE_DEV_050.md).

**DEV 0.40.1 (historical):** separate strict inventory profile with PO maker/checker approval, cancellation, supplier returns, in-transit transfer, batch stock count review, moving-average valuation and cooking consumption cost reporting. Run `RUN_INVENTORY_COMPLETION_LAB.cmd` then `RUN_INVENTORY_COMPLETION_DEMO.cmd`. Port 4305, new synthetic directory, no migration. `RUN_QA.cmd`: 560 desktop tests. See [Inventory completion guide](docs/INVENTORY_DEV_0401.md). No native/backoffice inventory UI or production accounting.

**DEV 0.40 (historical):** inventory lab with recipes, purchase receiving, immutable stock movements, and cooking-time consumption. See [Inventory guide](docs/INVENTORY_DEV_040.md). Run `RUN_INVENTORY_LAB.cmd` then `RUN_INVENTORY_DEMO.cmd` in another terminal, synthetic profile only. `RUN_QA.cmd`: 534 desktop tests. No production or native inventory integration.

**DEV 0.30.1 (historical):** new additional-order and durable print intent API; see [Kitchen completion guide](docs/KITCHEN_DEV_0301.md). Use a fresh synthetic lab profile; do not migrate/delete previous databases. No actual print worker or native approval/payment integration. `RUN_QA.cmd`: 508 desktop tests.

## First Android run (Windows)
1. Install Node 22.x >=22.13 and Android Studio/SDK/JDK; run `RUN_DIAGNOSTICS.cmd`.
2. Run `SETUP_ANDROID_ISOLATED.cmd`. It stages the same canonical mobile code and four shared packages into `.native-lab/mobile`, then resolves only this workspace, checks Expo compatibility, typechecks and exports an Android JS bundle. Internet is required. No Docker, PostgreSQL, Prisma or Next.js install in this path.
3. Run `RUN_INTEGRATION_LAB.cmd` in a second terminal; keep it open. Read `demo-data/integration-lab/LOCAL_CREDENTIALS.json` locally; never share the credentials.
4. Start one emulator or connect one authorized USB device. Use `RUN_ANDROID_ISOLATED.cmd emulator` or `RUN_ANDROID_ISOLATED.cmd usb`. The preflight checks ADB selection and the lab API; USB mode sets ADB reverse for port 4300 and Metro 8081. The command requests an Expo development build, not a release APK.
5. Execute the manual workflow in `docs/NATIVE_BRIDGE_DEV_0105.md` and record results against `docs/NATIVE_GATE_DEV_0104.md`. Only use synthetic data. Do not clear existing app data or downgrade an active database.

If setup fails, retain the failing step and sanitized error text. Share `docs/ENV_DIAGNOSTICS.json`, not .env, credentials, databases, or unreviewed npm/ADB logs. The isolated stage is generated, not a second canonical source: changes must be made to the canonical root and a new stage prepared. Keep successful lockfiles, and preserve existing staging directory instead of deleting it blindly. See `docs/NATIVE_STAGE_DEV_0106.md` for details. Full backend setup remains in `docs/README_DEV_0104.md`.

## New lab workflows
Use only a fresh synthetic lab directory for the new waiter credentials and table fixture. Cashier: save a DINE_IN bill, open its detail, then choose/move a local table; `/pos/tables` shows this terminal only. Waiter: use generated waiter login with tenant/outlet IDs; submit a request online and view/cancel it. Cashier inbox is read-only; no actual order is created by waiter request. See `docs/TABLE_WAITER_DEV_020.md`.

## Shared authority lab (separate from normal Android path)
Run `RUN_SHARED_LAB.cmd` for a separate synthetic loopback HTTP service on port 4303. Use the API workflow in `docs/SHARED_AUTHORITY_DEV_0201.md`; do not point native POS at it. Central request acceptance, occupancy, pause/resume epoch and unpaid void are tested on desktop; no shared financial settlement, authenticated physical LAN or cross-host handoff. Kitchen tickets now dispatch on acceptance. Legacy cashier inbox remains read-only in the normal Android workflow.

## Kitchen lab (fresh synthetic data only)
Run `RUN_KITCHEN_LAB.cmd` in a separate terminal (port 4303), then `RUN_KITCHEN_DEMO.cmd` to create one routed sample order. Run `RUN_ANDROID_KITCHEN.cmd emulator` or `usb` after isolated setup for the KDS/waiter native source path. Never run this against production. See `docs/KITCHEN_DEV_030.md` for endpoints, credentials, and constraints. Native cashier acceptance/payment is not enabled for shared orders. Do not reuse older shared-order DBs for kitchen dispatch; no automatic ticket backfill.

## Evidence
See `docs/QA_RESULTS.json`, `docs/QA.log`, `docs/KITCHEN_QA.log`, and actual HTTP demo output `docs/KITCHEN_DEMO.log`. Strict domain and syntax checks do not constitute full framework build. npm DNS EAI_AGAIN; native and PG gates remain open. All 186 PRD acceptance cases NOT_RUN. Next DEV 0.30.1 kitchen completion: additional orders, printer dispatch, station permissions and reconciliation.

## DEV 0.90.1 — Unified owner workspace
Start `RUN_UNIFIED_LAB.cmd`, then `RUN_UNIFIED_DEMO_SETUP.cmd` in another terminal. Visit http://127.0.0.1:4310/owner and use the printed IDs and local synthetic credentials. Unified backup/restore: `RUN_UNIFIED_BACKUP.cmd snapshot|verify|restore` (see guide). 726/726 backend, 79/79 fixture DOM. The 0.90 historical section above describes the previous API-only runtime; the 0.90.1 runner now serves the owner workspace. No live browser/native/production acceptance claimed. See [DEV 0.90.1 guide](docs/UNIFIED_DEV_0901.md).

## DEV 0.90.2 — unified operational workspace (synthetic only)
Start `RUN_UNIFIED_LAB.cmd`, then in a separate terminal run `RUN_OPS_DEMO_SETUP.cmd`. The latter creates a NEW synthetic restaurant (not the empty owner demo), seeds a catalog, inventory receipts, recipes, and authority using actual APIs, and writes `demo-data/unified-lab/OPS_DEMO_LOCAL.json`. Use separate tabs at `http://127.0.0.1:4310/ops` with WAIT, CASH, KIT credentials from `actors`; owner credentials work at `/owner`. Do not share that file. Completed setup is not repeated; incomplete setup fails closed and needs manual inspection of synthetic data. `RUN_OPS_QA.cmd` runs focused HTTP tests. `npm test` runs all Node tests. Browser test harness: `python tests/ops-browser-qa.py` (requires Python Playwright and Chromium; see scope in docs). All routes are lab-only and connected online to loopback; not native/offline deployment.

Current QA: 798/798 backend; 96/96 owner fixture DOM; operational HTTP bridge 4/12 passed before timeout (8 incomplete), not a complete regression.

## DEV 0.90.17 — Native build gate (PARTIAL)
Separate bundled Android acceptance profile (`id.tavora.offlineqa`), explicit lock bootstrap and verified build/install/observation runner. See `docs/NATIVE_BUILD_GATE_DEV_09017.md`. SDK/registry/ADB and native acceptance remain blocked; no APK. Server profile v10 unchanged; server-signed expiry and key rotation deferred.

### Recommended next step: bundled Android acceptance
`RUN_ANDROID_ACCEPTANCE.cmd inspect`, then `bootstrap`, then `build`; use a clean test target for `install` and `capture`. See the runbook for exact parameters. Native build not completed in this environment. The existing development client remains useful for online development but cannot prove cold-start offline behavior.

## DEV 0.92.3 increment 4 — Served Item Billing Correction (PARTIAL)
`RUN_PARTIAL_VOID_QA.cmd` executes the dedicated synthetic HTTP/SQLite suite. Supervisor web route `/ops/cashier/{orderId}/partial-void` reduces a fully served unpaid bill, preserving kitchen and stock history. See `docs/PARTIAL_VOID_DEV_09234.md`. Runtime remains 0.90.27; no APK or production approval.

## DEV 0.92.4 Increment 4 — Transfer approval (PARTIAL)
- Opt-in permanent outlet maker-checker, immutable command-backed reservations, review, shift closing guard and reconciliation. 143/143 focused regression; see docs/TRANSFER_APPROVAL_DEV_0924_INC4.md and current QA logs. Browser interaction, native build, formal acceptance, production rollout and opening float accounting remain open.

## Early Access 03
Foto menu dummy tersimpan lokal. Instalasi baru memiliki enam menu; database lama tidak ditimpa. Baca [panduan EA03](docs/BETA_EARLY_ACCESS_03.md).

## Early Access 04
Restaurant-first Customer Menu redesign and product detail configurator. See [EA04 guide](docs/BETA_EARLY_ACCESS_04.md). Other workspaces and business logic unchanged.

## Early Access 05
Customer redesign; see docs/BETA_EARLY_ACCESS_05.md. PowerShell: `.\RUN_BETA_LOCAL.cmd`.

## EA06 Customer Menu
Customer redesign and mobile checkout sheet: [change notes and QA](docs/EA06_CUSTOMER_DESIGN.md).

## EA07 — Web workspace overhaul
New visual ordering workbench for waiter, cashier inbox and bill columns with table status tiles, KDS status lanes, management shell and catalog thumbnails, branded entry and login. See [scope and evidence](docs/EA07_WORKSPACE_DESIGN.md). No database migration. Run `RUN_BETA_LOCAL.cmd` (PowerShell: `.\RUN_BETA_LOCAL.cmd`). Synthetic loopback only.

## EA09 — Rich synthetic demo and cashier catalog
Run `.\RUN_BETA_RICH_DEMO.cmd` in PowerShell for a separate synthetic history dataset. See [EA09 guide](docs/EA09_RICH_DEMO_AND_CASHIER.md).

## EA16
Use `RUN_BETA_LIVE_DEMO.cmd` for fresh isolated live-service synthetic demo; see `MULAI_EA16.txt`. Premium demo unchanged.
