## EA300 — Current release limits
- Proposed closed localhost synthetic web pilot only. 0/66 UAT; 60 required in proposed local scope, 6 LAN/native outside scope. Formal baseline 0/186. Windows wrapper not executed on Windows; direct browser navigation blocked; Android toolchain not rechecked and no APK. No physical printer, production data, public exposure or signed release. See docs/EA300_RELEASE_GATES.csv. Historical entries below are not current status.

## EA200 — Current release limits
- Web closed synthetic pilot candidate only. Android lockfile/SDK/JDK17 missing in QA host; iOS, physical Windows/phone/printer, independent UAT, production security and design freeze not accepted. 41 independent scenarios and 186 formal baseline cases remain NOT_RUN. See docs/EA200_RELEASE_GATES.csv. Historical entries below are not current status.

## EA136 — Treasury scope
- No real bank integration, opening bank balance, automatic statement matching, direct bank payments, account edit/close or evidence upload. Reconciliation observations never post journal adjustments. Pending transfers do not reserve funds. Never downgrade data with BANK journals. Physical acceptance and production remain NO-GO.

## EA88 — Pilot limits
- Logo upload requires existing Python/Pillow image engine; setup checks are not a full provisioning wizard. Table QR is a link hint, not table authorization. No physical scan or printing verified. LAN HTTP, synthetic private network only; Android/iOS/Windows physical acceptance remain open.

## EA37 — Persistent LAN recovery limits (supersedes EA35 in-memory session limitation)
- Eight-hour lifetime, same origin/database/cookie required; no cross-device or pre-EA37 session recovery. Browser policy blocks direct Chromium verification. HTTP only, synthetic private network, no production use.

## EA35 — Customer LAN pilot limits
- Trusted private network and synthetic data only. HTTP not encrypted; session/code/ownership ephemeral, old orders require staff reconciliation after expiry/restart. Windows/firewall and actual phone acceptance not run. No production/APK claim.

## EA14 — Scope limits
External image upload, full drawer rollout, broad UX audit, native and Windows testing remain pending. Existing premium seed unchanged. See docs/EA14_INTERACTION_SYSTEM.md.

# EA13 limitations
Local synthetic only; arbitrary uploads not supported, existing catalog version constraints remain. No full regression, Windows, native or printer retest.

# EA11 limitations
Floor positions illustrative; cash-only settlement. Finance, catalog upload and other EA10 follow-ups remain. Full regression, voucher-specific UI, timed polling, Windows and native/physical acceptance not rerun. Synthetic local only.

# EA10 limitations
Commercial demo is synthetic local only. Gross trend and item ranking are not net revenue. Full regression, broad UI regression, Windows, Android and physical printer not rerun. Existing data is not enriched automatically. Cashier checkout, floor plan, individual finance screen redesign, photo upload still pending.

## BETA PREP 03
Browser printing is a manual OS dialog, not ESC/POS, native printing, automatic printing, or print delivery confirmation. Actual printer, Windows driver, paper length/cut and USB/Bluetooth/LAN not tested. Original payment snapshot is not adjusted for later refunds. Synthetic copies only. Android SDK/lock/JDK baseline/registry gates remain blocked; no APK, actual device QA or production release. Full regression not rerun; broader browser regression timed out after seven PASS.

## BETA PREP 01

Synthetic local web preview only. No Android APK or device acceptance. Browser direct-network test blocked by environment; Windows runner untested. Existing offline grants finite, mixed payment isolated, no physical receipt printing. Full regression not rerun. Incomplete first setup never retries automatically; preserve data and follow recovery guide.

## DEV 0.92.4 increment 1 — PARTIAL
Shared strict shift only, direct supervisor recording (not independent approval); no physical transfer, native or offline UI, active drawer refunds or expenses, opening float remains unbooked. Do not downgrade DB with transfer history. Browser interaction and native build not verified; formal acceptance NOT_RUN. See docs/DRAWER_TRANSFER_DEV_0924.md.

## DEV 0.92.3 increment 6 — PARTIAL
- One active plus 20 named held carts on dedicated offline terminal only. No cross-device sync, rename, auto-swap, discard history or reservation. Repeated hold/recall after success returns conflict; reload status. Native framework and device behavior unverified. Do not downgrade with held drafts. Production NO-GO.

## DEV 0.92.3 increment 2 — PARTIAL
- Cash split only, all groups funded atomically. No separate payments/receipts, split refund, voucher/loyalty, native split UI, or interactive browser QA. No merge or partial void. Actual APK/device/formal acceptance unverified; production NO-GO.

## DEV 0.92.3 — PARTIAL
- Table move only after service, resolved print jobs and no pending requests. No native move UI; stale waiter drafts not occupancy-bound; historical print copies retain original table. New browser screen unverified interactively. Split/merge, partial void and cashier drafts deferred. Full regression incomplete, formal acceptance NOT_RUN, production NO-GO.

## DEV 0.92.1 — PARTIAL
Registry probe fails, lock and SDK absent, local JDK 21 not QA baseline 17, no ADB verified. Windows CMD, Expo framework typecheck, Gradle, native build and device acceptance not run. Runtime unchanged (0.90.27). Full regression 936/936 historical, 59/59 current focused. New runner does not install or auto-repair toolchain; no production readiness.

## DEV 0.90.27 — PARTIAL
Refund UX is unified owner web only; credit note is internal TXT, not fiscal. Candidate list limited to 200, exact scoped reads authoritative. Recovery is same-tab sessionStorage only; no cross-tab/device lock or automatic resolution of rejected recovery. No physical payout proof or stock return. Native/refunds of offline/mixed/digital/voucher/loyalty remain unsupported. Browser QA uses mocked HTTP, actual HTTP tested separately; no actual download-byte verification. Android lock/SDK/ADB blocked. Production NO-GO.

## DEV 0.90.26 — PARTIAL
Mixed settlement synthetic Payment Lab only. One digital capture and cash tender; no real provider, native mixed receipt/checkout, mixed refund, vouchers/loyalty, partial capture ledger, chargebacks or compensation for captured intent with unpaid cash remainder. Mixed shift/handover not directly tested. No downgrade after mixed settlement. No physical printer/device acceptance. Android lockfile, SDK 37 and ADB missing; 186 formal cases NOT_RUN.

## DEV 0.90.25 — PARTIAL
Refund API only; manual verified treasury payout, not physical transfer. No active-drawer, offline, voucher, loyalty, digital, mixed or line-item refund; no stock return, credit note, refund status on receipt or UI. Original settlement listing gross. v10 additive schema; backup first, no downgrade after refund. Native build and 186 formal acceptance remain open.

## DEV 0.90.24 — Durable waiter draft (PARTIAL)
Native shared-online waiter only, one draft per scope, fresh catalog required to edit or send. Guest count must explicitly be saved; unadded configuration is volatile. SQLite native adapter, true device process death, storage corruption, backup/restore and power-loss not tested. Existing pending fence clears pending and does not restore draft; review physical order before recreating. Dedicated offline cash draft and unsent checkout form fields not covered. No production native build, no full device acceptance. See `docs/NATIVE_DRAFT_DEV_09024.md`.

## DEV 0.90.23 — PARTIAL
Foreground-only periodic GET polling; no push, no background or offline shared operations. Multi-endpoint reads non-atomic; actual RN UI, throughput, latency, accessibility and device lifecycle untested. Unsent waiter draft volatile; accepted submission still clears before durable reservation is confirmed. Full regression incomplete (569 PASS observed), framework and APK blocked, no device acceptance. See docs/NATIVE_POLLING_DEV_09023.md. Production NO-GO.

## DEV 0.90.20 current limitations
Native commerce UI is source-only. Variant tests use catalog fixture; actual HTTP tests use egg modifier. Native shared remains online-only. Draft clears upon submission attempt and is not persisted pre-send. Manual refresh, no native receipt detail/reprint, no shared supervisor void. Quote is not voucher reservation. Offline QA APK profile deliberately excludes shared UI; separate shared standalone profile not implemented. Build attempt exits on missing lockfile; SDK 37 and ADB missing, DNS EAI_AGAIN. Actual React Native framework typecheck and device acceptance not executed. 186 formal cases remain NOT_RUN, NO-GO. Prior entries historical.

## DEV 0.90.19 limitations
- Signed lease protects PIN access only; does not enforce server grant expiry or prove time of offline sale. Online live session path remains session-bounded. Revocation not immediately observable offline; local wall clock/secure storage are not trusted time or anti-rollback. Existing unsigned permits require online reactivation. No key recovery/rotation. Issuer is synthetic, HMAC-derived from operator token, trust-on-first-use pin via loopback; not production key management/attestation. SecureStore and noble runtime untested.
- Actual bootstrap stopped after 25 seconds, exit 124; npm registry DNS EAI_AGAIN, lockfile not generated, SDK 37/ADB missing. No APK, native typecheck or acceptance. Database v10 unchanged. No production use.

Final QA: 875/875 backend and tooling, 46/46 focused (8 new), 103/103 owner DOM and 12/12 operational DOM + HTTP bridge (web before final POST-only/native text change). 72 TS/TSX parsed and 96 staged files; native framework typecheck and APK BLOCKED.

## DEV 0.90.18 limitations
- Registry DNS EAI_AGAIN, no lockfile/SDK/ADB/Expo dependency; actual build exits with LOCKFILE_MISSING. No APK, device or native framework verification; 0/14 device scenarios, 0/186 formal acceptance.
- Lock import only exact current manifests and user-supplied SHA256; does not bootstrap initial lock or pin Gradle/SDK. APK hash requires standard single base APK and readable shell path; actual device permission behavior untested.
- Key check is a software precheck, not atomic with SecureStore/SQLite or protection against rooted devices. Local permit remains session-bounded, no server-signed expiry, trusted time, key rotation, recovery or anti-rollback. In-process high-water is not guaranteed durable across crashes. No schema or visual changes.
- Backend/tooling 867/867, owner fixture DOM 103/103, ops DOM+HTTP bridge 12/12; production NO-GO.

## DEV 0.90.16 limitations
- Local PIN permit only, not server-signed offline identity or actual server grant expiry. Software key and verifier in SecureStore; no hardware attestation, anti-rollback, trusted elapsed time, rotation, lost-key recovery or encrypted SQLite. Revocation while disconnected cannot be observed. Clock rollback only relative to observed high-water; crash/deletion failure may leave old permit; compromised device or restored backup may bypass controls. PIN KDF, Expo storage, background and actual restart behavior NOT_RUN. Explicit logout/new login clears permit when vault works. Existing grant expiry/retirement and stock exception resolution remain partial.
- 849 backend, 103 owner DOM, 12 ops DOM + HTTP bridge (web runs before final native-only changes). Native adapter 20 focused tests on Node SQLite/HTTP and simulated vault. Registry EAI_AGAIN; SDK/ADB/Docker/dependencies/lockfile missing. Actual native build and 186 acceptance NOT_RUN, production NO-GO.

## DEV 0.90.15 limitations
- Dedicated mobile offline source uses strict SINGLE/FROZEN_RECIPE/allocated grant; online login first; no offline auth after process death/expiry. No expiry/rotation, hardware-attested key or anti-rollback, lost key recovery, forced reconciliation or grant reactivation. SecureStore seed is software-accessible; no hardware protection claim. Lost SQLite with key or key with existing binding fails closed; interrupted first bootstrap may require investigation. Native app database unencrypted, backup/restore not implemented. No physical cash/stock proof. Local histories capped at 100 rows (open first). Explicit sync, no background sync. Native platform lifecycle, memory/connection cleanup, actual dependency graph, framework typecheck, APK and iOS not verified. No cash-in/out, refund, multiple shifts, partial handover or recount.
- 838 backend pass; 103 owner fixture DOM pass; operational 7/12 passed then harness timed out, 5 incomplete. All 186 product acceptance NOT_RUN. Registry EAI_AGAIN, SDK/ADB/Docker/dependencies/lockfile unavailable. Existing web UI unchanged and still labeled 0.90.14. Server profile v10 unchanged. Production NO-GO.

## DEV 0.90.14 limitations
- `shiftMode: SINGLE` API opt-in; single grant/shift, basic Node SQLite only. No Expo SQLite, hardware-backed keys or offline login. Declaration/manifest is not proof of physical receipt or event time; modified device may bypass local triggers. No cash-in/out, partial handover, recount/rejection, float shortage (counted below opening), payroll treatment, or general journal reversal. Close immutable; incorrect counts require investigation. A blocked or lost terminal may leave grant/stock/cash unresolved; no emergency recovery. No native UI for offline shifts.
- Profile v10 requires exact verified v9 snapshot copy migration; v8 → v9 code retained but current CLI migrates v9 → v10 only. Historical migration fixture tested, no live/in-place upgrade. Stop all clients and runtime, never run source and destination simultaneously. Backup unencrypted; no local outboxes/keys. Product acceptance 0/186, direct browser E2E/native/production NOT_RUN. Registry DNS_TIMEOUT, SDK/ADB/Docker/dependencies/lockfile blocked. Operational DOM suite completed before final audit-only replay refinement; targeted and complete backend rerun after refinement.

## DEV 0.90.13 limitations
- Profile v9; copy-only migration supports exact released v8 schema and verified snapshot only. Old runtime must be stopped, never run both copies. Local outboxes, credentials and signing keys are not in server snapshot. Snapshot is not encrypted or tamper-authenticated. Crash interruption can leave an incomplete destination: inspect/restore separately, never promote it without success. No safe rollback after new activity without reconciliation, no v1–v7 chain.
- Optional allocation only on new FROZEN_RECIPE grants, API-only, basic Node SQLite local control, virtual stock quantities. No physical stock proof, secure offline grant or anti-rollback, top-up/rotation, automatic release, or exception resolution for missing physical stock or revoked device. Legacy lanes remain unallocated and cost may be unknown. Unknown COGS or conflicting paid evidence can hold a reservation indefinitely. Offline shift/float and native adapter still absent.
- Registry EAI_AGAIN, SDK/ADB/Docker/dependencies/lockfile unavailable. Actual native, direct live browser E2E, PostgreSQL and 186 acceptance NOT_RUN; production NO-GO.

## DEV 0.90.12 limitations
- Fresh unified v8, no migration from v7. Recipe mode is explicit API-only opt-in; freeze includes only current recipe definitions matching catalog. Basic Node local selection guard only, not native or hardware-attested. No offline stock reservation: shortages may reject already-paid events, leaving signed evidence pending; no forced correction. Whole batch rolls back on shortage. COGS valued at ingestion (not event time), no physical consumption proof. Legacy grants have unknown COGS; financial result partial.
- No offline shift/float reconciliation, secure key storage, native adapter, expiry, rotation, inventory escrow, event-time posting, actual PostgreSQL or hardware/device acceptance. Registry DNS timeout, ADB/SDK/Docker/dependencies/lockfile missing; production NO-GO.

## DEV 0.90.11 limitations
- Fresh unified v7, no migration from v6; existing installed v6 local lane not supported for in-place upgrade. Cancellation is a local immutable overlay, not server void; raw legacy order status OPEN must not be read without the overlay. No cancellation of paid orders, no native/advanced POS adapter.
- Signed evidence requires active scoped session and valid registered key; no recovery for revoked credentials or corrupt payloads. 100 reports per terminal, latest 200 outlet rows/20 notes per case; no pagination or raw evidence export. Manager notes do not resolve permanently rejected sales, change journal, clear outbox or override sequence. Exact normal ingestion is the only automatic resolution. Pending/conflicting evidence may prevent seal/retirement indefinitely; evidence reported after retirement does not undo it. No device attestation, expiry, rotation, offline inventory/COGS or shift.
- Registry DNS EAI_AGAIN, SDK/ADB/Docker/dependencies/lockfile missing; native framework, Expo SQLite, Android/iOS, physical network/hardware, PostgreSQL, direct browser and all 186 acceptance NOT_RUN.

## DEV 0.90.10 limitations
Profile v6 only; migration v5 not implemented. Local cap and freeze are basic Node engine opt-in, not integrated into React Native, advanced POS, or offline authentication. No device attestation or anti-rollback guarantee; manifest is a declaration from registered signing key. Open unpaid orders reserve quota and block sealing. No cancel/repair path for these orders. Rejected sales remain pending, no forced deletion. Emergency device revocation can strand pending sales; retirement is separate and does not free shared authority or issue a new grant. No expiry, secure storage, offline inventory/COGS, shift/float reconciliation, real device tests or production acceptance.

## DEV 0.90.9 limitations
- Fresh v5 only; no v4 migration/downgrade. No actual React Native transport to new endpoint. Node signed outbox is synthetic and signed at upload, not proof of physical payment or original sale timestamp. No secure key storage, offline authentication or time-bound device grant. Grant immutable, one terminal/user/catalog, finite acceptance limits; locally unenforced. Over-limit/invalid transactions remain pending, no correction/reconciliation UI; expired/revoked user/device may strand events. No safe regrant/retirement/key rotation. Existing authorized streams can upload after subscription suspension/expiry if identity remains valid. Administrative guards cover accepted outstanding cash only. No recovery from divergent backup.
- Revenue, service and tax only at server receipt time. Offline inventory/COGS, shift/float, refund, mixed tender, discounts, cash variance and partial remittance not integrated. Profit/stock incomplete; no accounting sign-off. Owner list latest 200 without pagination, grant management API-only. A cash remittance records human attestation, not a real transfer.
- No actual native Android/iOS, Expo SQLite, physical network partition, PostgreSQL/RLS, live browser or acceptance testing. NO-GO.

## DEV 0.90.8 limitations
- Fresh v4 only. No automatic migration from v3; no downgrade. Never connect existing device journal to a restored/divergent authority without reconciliation.
- Recovery fence is not a refund/void/cash adjustment; manager manually verifies physical state. Request alone does not prevent a write. Committed IDs require exact replay; cross-role/device recovery, rejection/withdrawal and review web UI pending.
- No autonomous unified offline writes or local POS authoritative ledger ingestion. Actual Expo SQLite, native UI, framework build, secure storage, Android/iOS, direct browser, PostgreSQL, hardware and product acceptance remain unverified. Current diagnostics: registry DNS_TIMEOUT, SDK/ADB/Docker/dependencies/lockfile missing.

## DEV 0.90.7 limitations
- Unified native source is online-only and dev-only via ADB reverse. Legacy local POS is separate and blocked in unified mode. Expo SDK dependency versions/lockfile and full framework build not verified. No actual native rendering, device storage or ADB execution; npm registry EAI_AGAIN, SDK/ADB/Docker absent.
- One pending command per identity/device/outlet/role/base; SQLite plaintext operational payload. No encrypted credentials, offline PIN, cross-device recovery, admin reconciliation or automatic clearing of rejected commands. A business rejection may block that scope until manually reconciled. Storage deletion, app uninstall, role change or divergent restore not covered.
- Native base menu only, manual refresh, full cash only; no unified offline sales, variants/modifiers, loyalty/voucher, refund, cash-in/out, print, enrollment UI, automatic KDS polling. Owner web still handles approvals. Native finance/SQLite behavior not inferred from Node protocol tests.
- v3 backend unchanged, no migration. Browser harness simulated, all 186 acceptance NOT_RUN, release NO-GO.

## DEV 0.90.6 limitations
- Fresh v3 unified profile only; older DB/snapshot not supported. No migration, no mixed-version clients. Preserve previous data. Strict handover activates only on unused shift profile.
- Cash difference posted to provisional CASH_VARIANCE, not legal/employee liability or tax classification. Opening float is still not a journal account. Count below opening is blocked, not resolved. No cash-in/out, general reversal/refund, or physical reprint.
- Handover requires two distinct administrators (or FIN maker and OWN/MGR reviewer). Physical custody is attested by humans; never a guarantee money moved. One pending per shift, newest 100 closed shifts/200 requests; no full pagination or durable owner form recovery.
- Native/Next/PostgreSQL/direct browser/physical LAN/hardware and 186 acceptance cases remain open. See QA_RESULTS.json for current completed vs interrupted suites.

## DEV 0.90.4 limitations
- Shift controls are opt-in per outlet, fresh unified schema v2. Older v1 database rejected, no migration; retain prior environment.
- Physical starting float is declaration only, discrepancy approval is not accounting adjustment; no cash-in/out, partial remittance, shift float handover, or shortage recovery. Exact receipts must be physically verified before remittance. No new shift on same device until prior linked receipts remitted.
- Manager review list newest 100 only; no full historical queries. Owner remittance form wired to tested API but dedicated UI test pending.
- User/device UI, authorized void/reprint, refunds, multi-tenant payment, native build, direct browser E2E, PostgreSQL/RLS, physical LAN and acceptance gates remain open. 186 acceptance NOT_RUN, NO-GO.

## DEV 0.90.3 limitations
- LocalStorage command journal is origin/browser-specific, not encrypted, can be erased, and requires Web Locks. Real cross-tab locking and browser restart persistence not verified; harness mocks these APIs. Avoid concurrent use of old client versions; conflicting migration records block work.
- Polling pauses on focused controls/hidden/busy state; no push notifications, no automatic checkout updates. Stale data remains visible with warning on failed polls.
- Member and voucher checkout cash-only, no loyalty redemption/refund; receipt history is read-only and restricted to paying actor/device. Not shift reconciliation, legal receipt or physical print.
- Device/user management, shift, supervisor void/reprint UI, native integration, real PSP, production migration and direct browser QA remain open. DNS registry/ADB/SDK/Docker/dependencies/lockfile blocked; 186 acceptance NOT_RUN, release NO-GO.

## DEV 0.90 unified limitations
- Cash-only synthetic API; no dynamic owner browser, native integration, digital payment, printer worker routing or direct local POS ingestion. Separate profiles still available but not unified. No production migration; use fresh directory.
- Quotas and new waiter admission enforced, not full operational entitlement policy. Existing requests can drain after expiry/suspension; no grace period. All operational profile flags activated even for STARTER, so other feature APIs are not package-restricted.
- Loopback only, no TLS/physical LAN, distributed fencing or PostgreSQL/RLS verification. Single local operator secret, no MFA.
- 717 backend and 69 fixture DOM tests; 67 requirements desk-reviewed (63 partial, 4 missing), all 186 acceptance NOT_RUN. Environment: npm registry EAI_AGAIN, ADB/SDK absent, dependencies and lockfile absent.

## DEV 0.85 SaaS limitations
- Isolated synthetic SQLite control plane, not a tenant provisioning API for existing operational labs/production. Entitlement flags are informational only; quota enforcement covers new resource allocation in this service. Expiry/suspension does not revoke existing merchant sessions; actual operational continuity not tested.
- Provisional fixed plans/durations, no pricing, real billing, PSP, invoices, automatic renewal or proration. Simulated renewal is an operator action only. Single local operator secret, no named operator RBAC, rotation, MFA, browser admin or production security. No resource lifecycle, recovery of lost device enrollment response, full pagination or migration.
- Loopback only; no production multi-tenant PostgreSQL/RLS validation. 708 desktop backend tests and 69 prior fixture DOM tests; zero SaaS DOM tests, no live browser, native or PRD acceptance. npm registry EAI_AGAIN; ADB/SDK unavailable.

## DEV 0.80.1 payment limitations
- Simulator-only HMAC canonical protocol, no real QRIS/PSP/QR code, no money. One synthetic outlet; separate profile, no migration. Signing secret lives in local credentials, never share. No real webhook or independent provider API. Expiry does not unlock; only signed terminal CANCELLED unlocks. Contradictory late PAID after CANCELLED flagged for manual review, not repaired automatically. Unknown intents rejected.
- Captured funds awaiting reconcile are not in GL; clearing is synthetic, not bank. No provider payout/fee, refund/reversal, mixed/partial tender, voucher/member support on digital path. No mutation UI for digital checkout or review resolution.
- No automatic receipt queue, USB/Bluetooth, scanner or display. Printer worker still promotion-lab only. All old production gates remain, including 186 acceptance cases.

## DEV 0.80 hardware limitations
- Actual TCP is loopback only; private LAN opt-in source untested on physical printers. Clean TCP close is not physical print proof. Some printers keep connections open and will report UNKNOWN.
- One-shot worker; no automatic resend; crash can leave CLAIMED. Supervisor recovery requires stopped workers and operator inspection; no external device fencing. Cancellation may race with send after final recheck. List capped at 200. No station ACL or recovery UI.
- ASCII only; modifier/variant IDs; optional cut disabled by default. Receipt formatter not connected to payment print queue. No cash drawer pulse, discovery, USB/Bluetooth, scanner, customer display, QRIS or provider verification.
- Prior unresolved gates remain.

## DEV 0.70.1 limitations
- Separate promotion lab profile. No data migration. Quote does not reserve quota; final settlement rechecks eligibility. One voucher, no stacking or full-discount order. No monetary points redemption, refund/reversal, customer segmentation beyond membership or digital ordering.
- Owner voucher UI uses basis points for percentage, UTC date controls and capped loaded rows. No cashier UI or live browser HTTP test; actual HTTP API tested separately.
- 659 backend and 66 injected DOM tests passed. Registry EAI_AGAIN, ADB/SDK absent, production/native/186 acceptance tests remain unverified.

## DEV 0.70 limitations
- Growth profile is synthetic only; member code is not a customer authentication credential. No name/contact, customer self-service, consent evidence beyond staff attestation, withdrawal UI beyond manager deactivation, retention/deletion policy, encryption/production privacy controls or export auditing. Existing history remains after deactivation.
- Points are cumulative non-redeemable activity indicators only, floor(net/10000) per paid shared order; tiers fixed at 30/100. No expiry, earning policy versioning, redemption, promotions, voucher, refund/reversal, native checkout, cross-outlet membership or digital ordering. Tier thresholds beyond Bronze not exercised in HTTP tests.
- Owner membership uses HTML lab with 200-row capped lists; no full pagination. DOM uses mocked fetch. Native/Next/Postgres and 186 PRD acceptance cases remain NOT_RUN. npm registry EAI_AGAIN; ADB unavailable.

## DEV 0.60.1 — outstanding limitations
- Same loopback-only Owner Lab and synthetic profile; no production migration or actual payments. Next.js and native source unchanged.
- Menu item editor only, not all catalog collections. Base recipes only, maximum 20 rows. Multi-line PO limited to 20 UI rows; receiving still single-line per action. Catalog update uses expected version (no command idempotency); check result after uncertain response. New menu needs a recipe before inventory-enabled cooking.
- Transfer is full receipt; destination must already have matching ingredient master; count uses loaded revision and rejects stale batches. Invoice receipt selector uses loaded movement history only. Sign out and sign in to switch outlet/role. No cross-refresh pending command persistence. No authorization inferred from visibility alone.
- CSV exports filtered loaded display strings, not typed XLSX or entire database. Formula-prefix protection and download tested with fixtures; journal period filter is client-side on loaded rows only. Cumulative financial report remains provisional. Lists retain server truncation limits.
- 631 backend/HTTP and 51 injected Chromium DOM checks passed; direct browser HTTP blocked in prior environment, not verified this release. npm ping EAI_AGAIN; ADB unavailable; no native/framework/PostgreSQL or product acceptance evidence.

# Known issues / release gates
- D06-001 BLOCKER: npm registry DNS EAI_AGAIN. No dependency install or lockfile. Native and full web/backend builds not verified; resolve dependency versions and commit lockfile before production work.
- D06-002 BLOCKER: no production authentication, enrollment, RLS, RBAC, signed events. Role menu is not security. Lab-only static token and stream identity; no real payments or sensitive data.
- D06-003 BLOCKER: NestJS is health-only; cloud transaction sync still targets POC simulator, PostgreSQL not yet tied to the ledger. Only three-table foundation migration implemented.
- D06-004: POC schema is not full DEV 0.03 schema; no automatic import from prior demo DB; migration version 1 applies fresh POC schema only. Draft cart is volatile, open-order list limited to 100. No automatic retry or background sync.
- D06-005: native responsive layout, screen readers and hardware not tested; Figma workspace pending. Waiter/KDS/owner are placeholders.
- D06-006: no physical LAN, printer, Android/iOS QA. CI not executed, no APK/IPA. Prior 186 acceptance cases NOT_RUN.
- D06-007: app and API do not expose production operations; loopback only by default. Development credentials in Compose are not secrets and must not be reused.

## DEV 0.07 superseding status
- D07-001 BLOCKER: registry still EAI_AGAIN; no full dependency install/build or lockfile. Docker/PostgreSQL not present in execution environment; migration and RLS runtime not executed.
- D07-002: auth source and desktop lab replace demo-only role navigation, but native offline PIN, secure key storage, SQLCipher, session recovery/refresh, trusted device signing, global/IP rate limit and hardware-bound enrollment remain open. Production self-service onboarding, custom role, owner recovery, password reset and assigning existing employees to more outlets deferred.
- D07-003 BLOCKER: old mobile simulator sync deliberately disabled, identity-aware transaction protocol not wired. Existing unscoped POC data not imported; local DB isolated per user/tenant/outlet/device, not final shared-terminal model. Never purge pending data.
- D07-004: web/native source not run; UI accessibility, real navigation, form validation consistency, field-level errors, revoke while active, real devices and hardware require QA.
- D07-005: Prisma models cover foundation only, auth migration SQL-first; schema parity and OpenAPI reconciliation remain open. RLS policy covers tenant; outlet enforced in service. Audit not tamper-proof against privileged DB admin.
- D07-006: 186 PRD acceptance cases still NOT_RUN. No production release. Prior design/Figma, physical LAN and printer gates remain.

## DEV 0.08 superseding status
- D08-001: signed scoped sync desktop implementation replaces unauthenticated simulator only for new desktop lab and unverified NestJS source; npm registry remains EAI_AGAIN. PostgreSQL, framework and native not executed.
- D08-002 BLOCKER: no native key lifecycle or trusted enrollment, private key only in memory in QA; mobile sync remains disabled, no background scheduling, no secure offline PIN. Signatures at dispatch do not prove historical authorization or correct catalog. Device revocation can strand pending sales; authorized recovery needed. Never discard queue.
- D08-003: shared bills rejected by new sync service; old Hub simulator is NOT authenticated. Authority transfer, physical LAN partitions, cross-device sync, reconciling conflicts and catalog distribution not implemented. Pull is matching mirror only, not restore.
- D08-004: retry backoff metadata persistent; caller schedules retries, no jitter or actual 24h outage. 10,000 same-price synthetic cash sales via desktop loopback; not native performance benchmark. No refund/mixed tender/QRIS. PostgreSQL RLS migration unverified; 186 acceptance tests NOT_RUN.

## DEV 0.09 outstanding
- npm EAI_AGAIN persists. No framework dependency installation, lockfile, Next/Nest/Expo runtime or Android/iOS build. UI and routes are source only.
- PostgreSQL catalog migration and RLS are not executed. Catalog stores whole immutable snapshot JSON text per outlet/version with relational tenant/outlet/actor FKs, not fully normalized entity tables; future migration/storage scaling and privacy lifecycle required. Do not store real customer/supplier data in immutable lab versions. Only basic names supported, no contacts.
- Bundle/package, unit conversion, central shared catalog propagation/price overrides, XLSX import, export, product images and bulk admin improvements deferred. Payment types are configuration only; checkout still cash. No configurable tax-inclusive/multiple tax/discount policies.
- Existing old snapshots stay usable; new signed tagged events verified by catalog version but untagged legacy lab path accepted. No guarantee of valid historical entitlement, version freshness or production security.
- Native cache/variant UI source not executed. Cached data survives DB reopen in desktop test, not evidence of device durability. Native login is online only and native transaction upload intentionally disabled. Cart draft not persisted across app termination; web login and unpublished drafts memory only.
- Master data source UI has section routes but record add/edit forms inline; granular record routes, actual reload, accessibility and full field/UX test pending.
- All 186 PRD acceptance cases still NOT_RUN; prior hardware, Figma, Local Hub, secure credential, and reconciliation gates remain open.

## DEV 0.10 superseding status
- Core POS new functionality limited to local single identity-bound database; persisted draft replaces previous volatile cart for committed changes. Relogin still online. Native runtime unverified; local tables additive, not final versioned migration. Legacy orders preserved, not migrated, visible read-only (max 100) and excluded from shift reconciliation.
- Cash only; no discounts/approval, split/merge, partial or mixed tender, refund, paid void or editing submitted lines. Dine-in and delivery are order labels only. No kitchen integration. Cashier may cancel unpaid local order with reason; finer approval policy pending.
- Shift/cash move/void and order-type metadata not in signed cloud event. Native sync disabled; local records not visible in back office. Exactly-once semantics for cash payment tested; submit and cash movement UI recovery after ambiguous completion still pending. Shift tied to user DB, no shared physical drawer coordination. History limited to latest 500 managed records. No physical printer integration.
- Native source only; registry DNS check failed, no install/build or native device run this turn. PostgreSQL/RLS, Figma, usability/accessibility, 186 acceptance cases remain open. No real merchant data.

## DEV 0.10.1
- Advanced events local-only; no native upload or server validation; legacy stats/reporting exclude them. Do not downgrade DB; older shift code omits advanced cash.
- Real approvals not implemented; default denies discount, manual external capture and refund; synthetic verifier used only in tests. No actual payment provider.
- Exact-conservation item split/merge only, no amount split, no rounded allocation or discounted split/merge; no complimentary advanced closure. Quantity edit only when catalog version unchanged; native UI does not add new lines.
- Refund only paid advanced cash, no refund allocation or legacy/external refund. Partial unpaid reversal not supported.
- Native build, actual UI, full framework type check, RLS, device/HUB/hardware, and all 186 acceptance cases still open. Registry DNS lookup failed.

## DEV 0.10.2
- Desktop signed approval proof uses real lab identity sessions, separate actor, exact command and atomic consumption. No native/API workflow, secure key store, trusted time, clone protection, real-time offline revocation or production policy. Existing native default remains deny. No provider verification.
- Signed advanced journal export and quarantine only; no server authoritative financial projection, no approval evidence bundle or trusted stream enrollment, no financial ACK or mobile upload. Advanced source records remain LOCAL_ONLY.
- Local unified shift cash-flow report excludes unlinked legacy data, no revenue/tax recognition or cross-outlet reporting. Native routes source-only. Allocation helper not wired to split/refund; nominal split, rounding on actual split/merge, partial reversal and refund tax allocation remain open.
- npm DNS lookup failed (getent exit 2); no dependency install/framework/native runtime. PostgreSQL RLS, hardware, Figma and all 186 PRD acceptance tests remain open. No pilot/production signoff. Do not downgrade DB.

## DEV 0.10.3 remaining gates
- Projection is a single-stream desktop lab with independently provisioned receiver baseline and preconfigured public keys; does not create cloud sales or produce authoritative ACK. Existing mobile/API unchanged. Missing lifecycle events and authoritative baseline/shift/cash synchronization; no global cross-stream reconciliation or trusted historical time. Approval evidence in lab is not proof against a compromised device backdating its event. No rotation, hardware-backed key protection or conflict resolution UI.
- Allocation helpers are previews only. Actual nominal split, rounded item split, allocation persisted against original refund, partial reversal remain open.
- npm registry DNS EAI_AGAIN; full framework build, native PIN/signing, actual Android/iOS, PostgreSQL RLS, hardware and PRD acceptance remain unverified. Do not use real financial data.

## DEV 0.10.4 release gate
Registry DNS EAI_AGAIN; no installed dependencies/lockfile, Docker, ADB or configured Android SDK in this runtime. API smoke could not connect. New runtime SQL and Windows scripts not executed on Windows/PG. Actual native APK/IPA, full TS/framework build, physical LAN/printer, native secure login and sync remain unverified. Lifecycle bootstrap lab only supports initial shift/open order, not ordered lifecycle and financial production streams. No PRD acceptance status promoted. Prior 0.10.3 allocation, refund and reversal gaps remain. Do not use real data or public deployment.

## DEV 0.10.5 status
- npm registry DNS EAI_AGAIN, Docker/ADB/SDK absent. No lockfile or actual Expo/NestJS/Next build, APK/IPA, Windows script execution or PostgreSQL RLS evidence.
- SQLite bridge is explicitly synthetic, only login/me/logout, catalog read/write and health; no cloud transactions, real multi-tenant RLS, full admin endpoints or authenticated LAN. Local credential JSON contains synthetic plaintext secrets; do not share, expose or package it. No real data.
- Native offline PIN, secure storage, upload, full signed lifecycle and approval/financial projection, hardware and 186 acceptance cases all remain open. No actual UI audit on Android. No new production feature claims.

## DEV 0.10.6
- Isolated workspace generation and preflight logic tested; npm dependency resolution, Expo full typecheck/export, Android/Windows execution and physical ADB remain blocked/unverified. Isolated lockfile not generated. Expo prebuild can change staged files; review drift rather than blindly overwriting. No APK/IPA.
- Same native offline PIN, secure storage, sync, financial integration, shared-table authority, PostgreSQL/RLS, Figma and hardware backlog. All 186 product acceptance tests NOT_RUN. No new production feature claims.

## DEV 0.20
- Local assignment is scoped to one identity/device DB, not shared outlet occupancy. No authenticated Hub, physical floor plan, table cleaning/reservation lifecycle, request acceptance, kitchen ticket dispatch, or signed cloud table events. Assigned split/merge blocked.
- Waiter request inbox is online loopback only, not a bill; no persistent native waiter draft/command across restart, no actual LAN, list limit 100, plain-item-only native selection. No Figma/native render verification. Old lab seed requires fresh synthetic directory for waiter credentials.
- npm registry DNS lookup still fails; ADB/Android SDK unavailable; no APK/IPA, full framework build, PostgreSQL RLS, or 186 acceptance test executions. No production data.

## DEV 0.20.1
- Shared authority is one SQLite database, not cross-host fencing or authenticated LAN. No safe handoff, trusted hub identity/TLS, clone protection, native routing or unified local/shared financial settlement; cannot pay shared lab orders. No automatic fallback.
- Request append/merge, KDS dispatch, reconciliation UI, pagination, physical floor plan and reservation lifecycle pending. Normal integration bridge remains read-only inbox.
- npm registry EAI_AGAIN; Android SDK/ADB absent; full framework, PostgreSQL, Windows, device and 186 PRD acceptance cases not verified.

## DEV 0.30 kitchen gates
- Existing DEV 0.20.1 orders do not have kitchen tickets; do not retro-dispatch them automatically. Use a fresh kitchen-lab directory. No downgrade with kitchen data.
- Category mapping is outlet-wide, current config only; immutable ticket station/route version survives config changes. Station filter is display-only, not station-level authorization; all operational users in outlet can read tickets. No item-level prep, added orders, re-fire, partial cancellation or waste/served reversal.
- KDS requires reachable authority; no offline fallback. Shared orders are not payable; no printer spool/physical delivery, KDS sound alerts, production TLS/LAN/failover or cloud settlement. No automatic backfill for existing shared orders.
- UI uses 5-second focus polling and fixed 15-minute illustrative elapsed threshold, not configurable SLA. History/queue capped at 200 with truncation indicator; pagination pending. Lost response retry ID in memory only, not durable after app restart. Native navigation/layout and Android launcher untested.
- npm DNS EAI_AGAIN, ADB/SDK unavailable, no full Expo/Nest/Next/PG builds. All 186 PRD acceptance cases NOT_RUN. No production data.

## DEV 0.30.1
Fresh lab required for additional orders; old uniqueness constraint blocks ADD; no migration or print backfill. Same catalog version/guest count only. No item cancellation/re-fire, station ACL, pagination, configurable SLA, hardware transport, claimed-job recovery for revoked devices, physical delivery reconciliation, UI for new endpoints or shared payment. All 186 PRD acceptance cases NOT_RUN; npm DNS EAI_AGAIN, native and PG/physical LAN gates remain open.

## DEV 0.40 open issues
- Explicit fresh synthetic inventory profile only; no legacy migration, native UI or production API/RLS. Single enabled outlet, no transfer. Direct/local POS not integrated; no shared settlement.
- Exact selection recipe required, no yield/portion/prep batching. Integer base units g/ml/each and integer purchase units only. No reservations, lots or expiry. Ingredient creation only.
- Latest receipt cost estimate not accounting valuation/COGS; no supplier invoice/payables, PO approval/cancel/return, inventory valuation, count sessions or transfer. No station/device-level authorization beyond existing KDS role.
- Consumption at start cooking is intentional; void after cooking does not restock, prepared-food waste classification not implemented.
- Capped lists without pagination; no dedicated UI, production sync, APK/IPA/PG RLS or actual native tests. Registry DNS EAI_AGAIN. All 186 product acceptance tests NOT_RUN.

## DEV 0.40.1 superseding status
- Separate strict lab profile, no migration. Legacy DEV 0.40 bypass remains only in old lab. Role-based online maker/checker not offline signed approval.
- Transfer full receipt only, no loss/cancel/partial/reversal or cross-host authority. Matching ID/name/base is a lab mapping, not global ingredient registry.
- Return aggregate stock only, no lot tracking/AP/credit note. Count is submitted batch, not warehouse freeze or blind recount.
- Moving-average valuation is a replay report, not GL; unknown costs remain null. No FIFO, recipe yield, production batches, direct POS deduction, period reports, real margin/COGS, checkpoints or inventory UI.
- Registry ping EAI_AGAIN; native/full framework/PG and earlier technical gates unchanged. 186 PRD acceptance cases NOT_RUN.

## DEV 0.50 finance lab
- New profile only, no migration from prior inventory labs. Fixed COA and JSON immutable journal entries; service validates balance, not a database-level posting engine. No production accounting sign-off or direct SQL tamper protection.
- Treasury cash is not POS drawer, no bank integration. No physical payout or deposit, only synthetic records. No sales revenue, tax/service liabilities, shared order settlement, legacy sale ingestion, daily sales reconciliation or P&L. Cooking costs recorded at consumption, not formal COGS recognition.
- Invoice is one net goods receipt, no tax/freight, multi-receipt allocation, multi-currency, due dates, aging, duplicate invoice checks across outlets, attachments or matching tolerances. Return after invoicing blocked; credit note required later. Positive unpriced stock count blocked; manual valuation correction workflow missing.
- Transfer clearing offsets only at consolidated scope; no consolidated financial report yet. Expense maker-checker only, supplier payment has role checks but not separate maker/checker. No general reversal/correction or bank reconciliation.
- Period close only past UTC month marker; no backdating or reopen supported, no close checklist or accrual review. Reports cumulative, not period-filtered; list endpoints capped at 200 with truncation.
- Full framework dependency install still EAI_AGAIN; native, Windows, PostgreSQL and production integration unverified. 186 PRD cases NOT_RUN.

## DEV 0.50.1 completion lab
- Fresh synthetic profile; old shared schema cannot be upgraded/downgraded safely without migration. No native UI or production API.
- Only full cash after all kitchen tickets SERVED; partial/mixed/prepay/refund/discount/reversal and legacy POS financial ingestion not supported. No true shift cash drawer, variance handling or physical cash verification.
- Service charge liability is provisional accounting policy. Cumulative partial operating result excludes unintegrated sales and other costs; no formal P&L, period filtering, consolidation, journal correction, supplier credit notes or statutory reporting.
- Maker-checker requests can become stale; no reserved funds or real payment transport. Journal report verifies ledger consistency, not actual cash/assets.
- Prior native, framework, PG, sync and hardware blockers remain. All 186 PRD acceptance cases NOT_RUN.

## DEV 0.60
- Owner Lab is a loopback SQLite synthetic profile, not the production Next.js/NestJS app. Token stored in browser sessionStorage; no production cookies/CSRF, HTTPS, account provisioning, or migration. Never expose externally. Logout failure can leave the server token valid until expiry.
- Actual browser HTTP navigation blocked (ERR_BLOCKED_BY_ADMINISTRATOR); DOM harness injects source and mocks fetch/storage/navigation. HTTP service and actual API responses independently tested. Windows/browser and Android/iOS remain NOT_RUN.
- Single-line purchase and receiving form only. Review and receive share PO detail route. Supplier invoices, recipes, catalog, transfers, counts, journal and settlement pages read-only. Outlet selection at login, not consolidated reporting. No full CRUD, exports, period filter or pagination.
- In-memory pending command preserved only while form stays mounted; ambiguous result after refresh requires checking records before resubmission. Server remains authority.
- npm registry DNS EAI_AGAIN, no full framework build, RLS, physical LAN, hardware, or 186 acceptance cases.

## DEV 0.90.1 additions / remaining limitations
Dynamic owner UI now on unified runtime (runner opt-in), not production Next.js. Exact IDs required; switch outlet by logout/login. No complete onboarding UI, user/device enrollment UI, subscription UI, or native checkout. Setup is create-only category/supplier/area/table; no full editing. SessionStorage bearer is lab-only; command recovery after refresh remains incomplete. Backup snapshot covers unified SQLite and operator credential only; no encryption, schema migration, operator token rotation, automatic cutover, external reconciliation, or concurrent authority recovery. Restored sessions revoked; never run two authorities from same snapshot. Browser DOM fixture and HTTP separate, no actual browser E2E. Current diagnostics still block registry, dependencies, Android and Docker; 186 acceptance NOT_RUN. Previous 0.90 audit is baseline, not production readiness.

## DEV 0.90.2 open gates
Operational web lab is online loopback only. UUID and device secret entry, manual refresh, no native offline checkout, no live browser network acceptance, no separate device enrollment UI, no voucher/member/digital payment checkout, no shift drawer/remittance UI, no void or reprint UI, no physical receipt printing. KDS polling/notifications not enabled; request list limited to newest 100; ticket list limited to 200. SessionStorage pending recovery is same-tab only, not durable across tab closure, storage clearing or another device. Ambiguous results remain locked locally for retry; storage loss requires operator reconciliation. No generalized recovery for owner forms. Demo setup partial failure requires manual review, no automatic rollback of completed API stages. Database schema unchanged; actual migration, PostgreSQL/RLS, Android/iOS, hardware and all 186 product acceptance tests remain open. Do not deploy to production.

## DEV 0.90.5 limitations
Admin API is unified lab only. Existing v2 DB receives additive table creation but upgrade is not specifically tested. Legacy merchant creation APIs remain, without new duplicate-device-name/replay semantics. Role CAS compares current role (ABA possible); no user disable/reset, membership revision, custom roles or rotation. Device secret only once; lost response requires inspecting list then revoke/re-enroll. Revocation checks active shift, unremitted cash and claimed print job, not client-local unresolved commands or offline state. Audit limited to 200 current-outlet rows; auth audit itself not tamper-proof. Admin pending command ID is memory-only. Supervisor void is role-gated, not separate maker-checker, and cannot void served/paid orders. Receipt detail is read-only. Cash-in/out, partial remittance, shortage and variance journal still missing. Full operational HTTP-bridge run interrupted after seven passed (5 incomplete); focused fixture DOM passed 3/3. Direct browser/native/PG/physical hardware and 186 acceptance NOT_RUN. Production NO-GO.

Current QA: 798/798 backend; 96/96 owner fixture DOM; operational HTTP bridge 4/12 passed before timeout (8 incomplete), not a complete regression.

## DEV 0.90.17 — Native build gate (PARTIAL)
Separate bundled Android acceptance profile (`id.tavora.offlineqa`), explicit lock bootstrap and verified build/install/observation runner. See `docs/NATIVE_BUILD_GATE_DEV_09017.md`. SDK/registry/ADB and native acceptance remain blocked; no APK. Server profile v10 unchanged; server-signed expiry and key rotation deferred.

## DEV 0.90.21 — PARTIAL
Shared QA runner is source-tested only; no APK or actual Expo/Android runtime. Full regression interrupted, no fresh browser QA. See docs/NATIVE_SHARED_BUILD_DEV_09021.md. All prior production blockers remain.

## DEV 0.90.22 — PARTIAL
Receipt list capped at 100, detail deep link same cashier actor/device only; no payment timestamp in existing immutable snapshot, no digital/offline receipt path here, no printer job or delivery acknowledgment. Share uses OS chooser with synthetic data only, not an audit of print or delivery. Supervisor native role limited to void and recovery, existing backend SUP capability policy broader (no comprehensive least-privilege redesign); no separate maker-checker for void. Server rejects served/paid/invalid epoch; UI does not prefilter served orders, rejected command requires existing manager recovery. No schema change. Full regression interrupted at 828 passes (0 failures observed), native build blocked; no browser/device acceptance rerun. Production NO-GO.

## DEV 0.91 audit
63 partial, 4 missing (reservations, production batch, QR self-order, external delivery); all 186 formal acceptance NOT_RUN. No APK, native, hardware, production database or live browser evidence added. See docs/FEATURE_PARITY_DEV_091.md and docs/RELEASE_GATES_091.md.

## DEV 0.92.3 increment 3 — PARTIAL
Combined cash checkout only, no permanent merge before payment. Separate historic receipts and journals, change attributed to final receipt; no combined fiscal receipt. Refunds blocked for batch settlements; no member, voucher, digital or sequential payment. Pre-confirmation selection volatile; existing web command recovery requires storage and Web Locks. UI source only; browser/native not exercised. All prior release gates remain open.

## DEV 0.92.3 increment 4 — PARTIAL
Only fully served unpaid bills with positive remaining total. Correction is not physical waste evidence; original COGS stays posted and no stock return/cancellation print is generated. Additions after correction blocked; cancel outstanding waiter requests manually. Maximum 100 corrections. No independent maker-checker, zero-bill write-off, pre-service void, native UI, actual browser interaction or native build. No schema changes. See docs/PARTIAL_VOID_DEV_09234.md.

## DEV 0.92.3 increment 5
Dedicated offline cart persists only committed edits, one per stream. Draft does not reserve stock/quota; validation at submit can reject. Named multiple holds, shared cashier UI draft, payment input recovery, device testing and downgrade support remain open. No real merchant data.


## DEV 0.92.4 increment 2 — PARTIAL
Active drawer refund synthetic shared only; no reserved payout funds or distinct physical payout state; no native or browser interaction evidence. Do not downgrade database containing drawer refund journals. Full TAP 985/985, wrapper exit unavailable. Production NO-GO.

## DEV 0.92.4 increment 3 — PARTIAL
Drawer operating expense only in strict shared handover mode. Existing back office expense API and table extended without schema change; evidence is a required textual reference, not a file or verification of its authenticity. No reservation, no separate cash payout state; supervisor approval attests manually verified physical payout. Cashier cannot submit through device API. No upload, inventory purchase accounting, offline expenses, or native/browser interactive acceptance. List/approval screens retain 200-row limit. No downgrade with drawer expense entries. All earlier release blockers remain.

## DEV 0.92.4 Increment 4 — Transfer approval (PARTIAL)
- Opt-in permanent outlet maker-checker, immutable command-backed reservations, review, shift closing guard and reconciliation. 143/143 focused regression; see docs/TRANSFER_APPROVAL_DEV_0924_INC4.md and current QA logs. Browser interaction, native build, formal acceptance, production rollout and opening float accounting remain open.

## BETA PREP 02
Synthetic loopback only. Injected Chromium DOM (fixture or HTTP bridge), not direct network browser QA. Browser draft remains in memory until successful checkpoint; cannot survive closing form before submission. Windows launcher, physical printer, native APK and device acceptance not verified. Full regression not rerun. All formal product acceptance still pending.

## Beta PREP 04
Local synthetic web candidate only. Direct browser network, Windows, actual printer and Android are unverified. Full regression not rerun; 186 formal acceptance unrun. Old port-conflict setup failure instruction superseded for EADDRINUSE before provisioning; failures after provisioning still fail closed.

## Early Access 02
Customer self-ordering is local only, no real QR/LAN, no customer login/production authorization, no kitchen-level status, no customer notes or photos. Browser session storage same tab only. Node 26 full runtime and Windows not verified; APK and physical printer pending.

## Early Access 03 limitations
- Fresh beta seed includes 6 menu items with four illustrative AI photos and two placeholders. Existing beta catalog unchanged; original demo image fallback only. No real upload workflow. Direct browser network, Windows Node 26, physical printing, APK and formal acceptance pending.

EA04: Customer Menu redesign. See docs/BETA_EARLY_ACCESS_04.md. Other workspaces unchanged. Windows/Node 26, Android and LAN remain unverified.

## EA05 limitations
Customer-only redesign. Other workspaces unchanged. Browser HTTP-bridge QA only; Windows/Node 26 and native devices remain unverified. No real transactions.

## EA06
- Customer-only redesign. See docs/EA06_CUSTOMER_DESIGN.md; direct browser network, Windows Node 26, LAN, native and production acceptance remain open.

## EA07 web UX — partial validation
Ops HTTP bridge regression timed out after four completed scenarios; full browser workflow (acceptance, KDS mutation, checkout, printing, handover) not reverified on EA07. KDS fixture covers grouping, controls and filtering, not real transitions. Cashier still accepts incoming customer/waiter requests; direct cash-register ordering not added. Owner subpages share new visual styles rather than individual redesign. Waiter selection retains original dropdowns for accessible/manual fallback. No new synthetic history, charts, native redesign or APK; Windows/Node 26 not tested here. Existing loopback restriction applies. No production data.

## EA12
Finance summary only represents loaded rows, not global totals. Full regression, actual CSV download, direct browser networking, Windows, native, hardware, customer browser interaction and formal acceptance remain unverified for EA12. Menu upload/catalog expansion/custom typography and new toast/skeleton/drawer remain pending. Production NO-GO.

## EA15
Visual and interaction scope only; 72 critical tests from pre-final polish, 7 bridge and 3 KDS fixture scenarios; actual Windows/native/physical printer/full regression pending. External photo upload and richer active state seed deferred.

## EA18 limitations
No external image upload, custom bundled fonts, complete per-page redesign or native build. PO summary and journal detail limited to loaded records. Gallery/table filters independent. See docs/EA18_DEDICATED_WORKSPACES.md.

## EA19 limitations
See docs/EA19_VISUAL_REFINEMENT.md. No production release or new native device evidence.

## EA32 — image-only catalog publication
- Catalog version changes can trigger RECIPE_CATALOG_STALE until appropriate recipes are republished. Reproduced via real HTTP integration; no bypass. See docs/EA32_LIVE_TRACKING.md.

## EA33 — scope of catalog compatibility fix
- EA32 image-only recipe conflict fixed in shared acceptance and additions, including pending requests. Non-media/no-op edits, missing history and ranges over 128 versions remain strict; offline grants and stale new submissions unchanged. See docs/EA33_CATALOG_INTEGRITY.md. Broad QA incomplete; not production-ready.

## EA312 acceptance status
Independent UAT 0/66, formal baseline 0/186. Windows host, direct browser acceptance, Android/iOS, physical printing and production are unverified. No release approval. See docs/EA312_RELEASE_HANDOFF.md.
