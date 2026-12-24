## EA160 — Core POS pilot
- [x] Targeted cashier, kitchen, customer and navigation improvements.
- [ ] Full screen-by-screen design audit, real Windows/phone/printer acceptance, native build, independent UAT.
- [ ] Production readiness, full onboarding wizard and remaining financial scope.

## EA136 — Treasury controls
- [x] Zero-balance bank master, transfer maker-checker, duplicate evidence detection, bank ledger reconciliation, manual statement comparison and backup restore.
- [ ] Bank opening balance cutover, direct bank-funded supplier payments, bank statement line matching, evidence upload, performance and physical acceptance.

# EA13 update
- [x] Premium seed and local artwork selection with preview.
- [ ] Arbitrary image upload with safe validation/storage, full interaction system and remaining UX audit.

# EA11 — partial commercial interaction
- [x] Area-grouped tables, status filters, cashier/waiter estimate, quick cash checkout.
- [ ] Finance screen redesign, upload photos, richer demo, global interactions, actual floor editor, full device acceptance.

## Beta-first PREP 03 (PARTIAL)
- [x] Browser receipt printing, read-only detail, 58/80 mm preview, focused HTTP and Chromium tests.
- [ ] Physical Windows printer acceptance and actual Android build/device acceptance (separate gate).
- [ ] PREP 04: critical QA, local synthetic web tester handoff; Android remains separate and blocked. No production or actual money use.

## BETA FIRST — PREP 01

[x] Unified local preview launcher and onboarding, tested HTTP/SQLite.
- [ ] PREP 02: UI/UX and critical workflow fixes from actual user testing.
- [ ] PREP 03: verified native build and printer.
- [ ] PREP 04: critical device QA and regression.
- [ ] Beta 0.1: controlled early access, no real money without release gates.
Defer advanced accounting and extended features; preserve unresolved backlog.

## DEV 0.92.4 increment 1 — PARTIAL
- [x] Verified internal cash-in/out for strict shared shifts, journal and reporting, owner form (source).
- [ ] Independent maker-checker, active drawer refund, direct operating expense, float accounting, offline transfer, physical/browser acceptance. Next: active drawer financial exceptions.

## DEV 0.92.3 increment 6 — PARTIAL
- [x] Dedicated offline named hold/recall/discard, restart recovery, no stock/ledger mutation, shift-close guard; adapter QA.
- [ ] Actual Expo and device QA; shared cashier hold/recall, audit of discard and cross-device recovery.
- [ ] Next: financial gap closure (cash-in/out with drawer accounting, active drawer refund design). Android release gates and 186 formal acceptance remain open.

## DEV 0.92.3 increment 2 — PARTIAL
- [x] Served shared order item split, server quote and atomic cash settlement, API recovery, two-group web source; 956/956 regression TAP PASS.
- [ ] Browser/device acceptance; sequential separate bills, split refunds, merge bill, partial item void, durable cashier draft, hold/recall.
- [ ] Android build and 186 formal acceptance. Next: merge bill design and implementation with historical constraints.

## DEV 0.92.1 — PARTIAL
- [x] Android toolchain discovery, diagnostic reporting and Windows handoff; 59/59 focused tests.
- [ ] B01 exact lock, SDK/JDK/ADB, both APKs and installed hashes; both preflights blocked.
- [ ] B02 14 offline and 38 shared scenarios, 186 formal acceptance. B03 integrated POS source/lab may proceed in parallel while B01 is blocked. Production NO-GO.

## DEV 0.90.27 — PARTIAL
- [x] Back-office refund list, request, independent review, exact balance and credit note, same-tab explicit command recovery.
- [ ] Native refund, active drawer, offline/mixed/digital/voucher/loyalty refunds, cross-device recovery, actual fiscal/physical documents.
- [ ] Android/iOS, native and live browser E2E, PostgreSQL/RLS and 186 formal acceptance.
- Next: DEV 0.91 feature parity and beta readiness audit; release NO-GO.

## DEV 0.90.26 — PARTIAL
- [x] Mixed cash + simulated digital settlement in isolated Payment Lab, atomic ledger, allocation snapshot, net cash remittance and synthetic receipt formatter; tested HTTP/SQLite. 935/935 full regression.
- [ ] Native/unified mixed checkout, actual provider, capture exception reconciliation, mixed refund, physical acceptance; refund UI and credit note next (DEV 0.90.27).
- [ ] All 186 formal acceptance, Android/iOS, production database and release gates.

## DEV 0.90.25 — PARTIAL

Final regression 928/928 PASS; focused 105/105 PASS; migration 5/5 PASS; core typecheck PASS.
- [x] Shared cash treasury full/partial refund after remittance/final handover, maker-checker, audit and journal reconciliation (HTTP/SQLite).
- [ ] Refund owner/native UI, receipt credit note, active drawer/online/offline corrections, voucher/loyalty reversal, fiscal rules, mixed payment/tender allocation, provider and device acceptance.
- [ ] Production DB and all 186 formal acceptance cases. Next: mixed-tender settlement design and refund UX.

## DEV 0.90.24 — PARTIAL
- [x] Native waiter saved cart, table, confirmed guest count, catalog version, local scope and stale revision protection (source + Node SQLite tests).
- [x] Atomic draft-to-pending handoff, failure rollback, actual HTTP response loss and idempotent recovery; previous pending compatibility.
- [ ] Actual native build, Expo SQLite runtime, physical lifecycle and network tests, 38 shared-device and 14 offline device scenarios, all 186 formal acceptance.
- [ ] Dedicated offline cart draft and checkout form persistence beyond existing command/outbox protection; unconfirmed guest/item input, multi-draft, device transfer and storage corruption recovery.
- Next DEV 0.90.25: refund, mixed payment & reconciliation. Production NO-GO.

## DEV 0.90.23 — PARTIAL
- [x] Native foreground polling for cashier, waiter, kitchen and service; stale revision guard, post-mutation reload, failure backoff, lifecycle isolation. 12 new tests, 73 focused PASS.
- [ ] Full regression, Expo typecheck, APK and real device lifecycle/network/UX validation. All 186 formal acceptance NOT_RUN.
- [ ] Durable unsent waiter drafts and recovery across process restart, physical reprint, mixed payments/refunds, production backend.
- Next DEV 0.90.24: draft persistence & transaction recovery. NO-GO.

## DEV 0.90.20 — PARTIAL
- [x] Native shared variant/modifier selection, scoped member and voucher quote, strict replay response binding (source + protocol tests).
- [x] 28 requirement source reviews, 87 formal scenario mappings, separate 15 shared-device cases.
- [ ] Dedicated standalone shared QA APK profile, native framework dependency/typecheck, physical UI acceptance, shared native receipt detail, supervisor void and polling.
- [ ] Actual 14 offline and 15 shared device tests; all 186 formal product acceptance.
- [ ] Independent signing key lifecycle, real provider, production Postgres/RLS, refund and mixed payments.

## DEV 0.90.19 — PARTIAL
- [x] Server-signed PIN access lease for registered strict CASH lane, expiry, audit, signature and scope checks; native source integration and Node/HTTP protocol tests.
- [ ] Independent production issuer key, authenticated trust provisioning, key rotation/recovery, trusted time/anti-rollback, signed grant expiry enforcement beyond PIN access, actual native platform execution.
- [ ] Windows dependency lock/bootstrap, Android SDK, framework typecheck, Gradle APK, device install/cold-start, 14 device scenarios and 186 formal acceptance. No production release until evidence.

## DEV 0.90.18 — PARTIAL
- [x] Lockfile import with explicit digest and manifest verification; installed APK hash gate; fail-closed local access and key binding checks.
- [x] Full Node and DOM regression.
- [ ] Actual dependency lock/bootstrap, Expo framework typecheck, Gradle build, installed APK hash on device, 14 device scenarios and all 186 product acceptance.
- [ ] Server-signed lease, trusted time, anti-rollback, signing key rotation/recovery, native runtime security and accessibility, permanent rejected-paid resolution, production backend.
- Next: Android device build/acceptance evidence (user Windows environment required if local environment remains blocked); do not advance production status based on Node tests.

## DEV 0.90.16 — PARTIAL
- [x] Local PIN permit protocol and native routes, bounded session expiry, attempt persistence, high-water, scope separation, online-only sync, existing-only workspace, precommit checkpoint, serialized disposal; actual Node integration regression.
- [x] Complete 12 operational DOM + HTTP bridge scenarios (five previously incomplete).
- [ ] Actual Android/iOS build and framework dependency/typecheck, device PIN/SQLite/SecureStore tests, secure OS lifecycle, real network interruption, all 186 acceptance. Server-signed expiring/rotatable offline grants, trusted time/anti-rollback, key rotation/recovery, permanent exception reconciliation remain open.
- Next DEV 0.90.17 — Native Build & Device Acceptance Gate. NO-GO until native evidence.

## DEV 0.90.15 — PARTIAL
- [x] Portable offline lane/sync, Expo-shaped workspace protocol tested, native source for dedicated CASH terminal, stock/quota/shift/cash/outbox and recovery, demo setup. SecureStore integration source only.
- [ ] Actual Expo SQLite, SecureStore, noble and mobile UI build/typecheck; device testing, offline PIN/secure auth after process restart, grant expiry, key rotation, anti-rollback, loss recovery, actual LAN.
- [ ] Finish 5 outstanding operational DOM scenarios; actual device QA and all 186 acceptance. Cash-in/out, permanent rejected paid correction, refund, earlier migrations, production PostgreSQL.
- Next DEV 0.90.16 — Device QA & Offline Authentication Hardening. Production NO-GO.

## DEV 0.90.14 — PARTIAL
- [x] Single-shift offline opening/closing (basic Node adapter), signed closing evidence, independent final handover and cash variance; v9 → v10 verified copy migration.
- [ ] Native secure offline storage, signing key protection, grant expiry/rotation, anti-rollback, actual Expo SQLite and local sync integration, Android/iOS build and tests.
- [ ] Multiple shifts, opening float shortage accounting, partial handover and recount/rejection, physical stock exception resolution, permanent rejected-payment correction, cash-in/out, earlier migration chain, PostgreSQL and all 186 acceptance.
- Next DEV 0.90.15 — Native Offline Adapter & Build Readiness (production NO-GO).

## DEV 0.90.13 — PARTIAL
- [x] Optional ingredient allocation across offline terminals and shared stock guard; basic Node local reservation; verified seal release; owner reserved/free stock.
- [x] Explicit copy-only v8 → v9 migration of verified snapshot; preserve source, historical data and revoke inherited sessions.
- [ ] Offline shift, float and cash variance reconciliation; permanent rejected-paid resolution; stock emergency/physical count exceptions; grant expiry/rotation, native secure storage and offline adapter; full earlier-version migration chain.
- [ ] Android/iOS, PostgreSQL, direct browser E2E, all 186 product acceptance.
- Next DEV 0.90.14 — Offline Shift & Native Lifecycle; production NO-GO.

## DEV 0.90.12 — PARTIAL
- [x] Opt-in historical recipe snapshot, basic Node local selection restrictions, atomic offline COGS and inventory journal, shortage and retry controls, owner cost detail.
- [ ] Stock allocation/escrow across isolated terminals; real offline shift, float, variance and remittance reconciliation; permanent rejected-paid correction; expiry, rotation, secure key storage and native sync.
- [ ] Database migration/restore compatibility, native build and all 186 product acceptance.
- Next DEV 0.90.13 — Offline Shift & Migration Readiness; production NO-GO.

## DEV 0.90.11 — PARTIAL
- [x] Unpaid basic Node local order cancellation and quota release; immutable signed pending evidence, manager note UI, derived acceptance state and seal/retirement guards.
- [ ] Permanent rejected-paid correction (no forced ACK or silent deletion), revocation/restore recovery, secure offline authentication/key storage, expiry and catalogue rotation.
- [ ] Actual Expo SQLite + native sync, offline inventory/COGS and shift, migration, native build and all 186 product acceptance.
- Next DEV 0.90.12 — Offline Financial & Inventory Reconciliation; preserve production NO-GO.

## DEV 0.90.10 — PARTIAL
- [x] Local basic-engine SQLite count/amount reservations, catalogue tag guards, immutable evidence, signed seal and permanent retirement after handover, seal/ingestion concurrency.
- [ ] Expo SQLite adapter, native auth and secure signing, expiring grants, reconciliation of rejected or unuploaded sales, catalogue rotation, offline inventory and shift/float, migration, Android/iOS and 186 product acceptance.
- Next DEV 0.90.11 — rejected offline evidence & native integration gates.

## DEV 0.90.9 — PARTIAL
- [x] Dedicated bounded catalog-pinned offline cash stream; existing Node SQLite outbox + signed HTTP ingestion and journal in unified database; offline drawer exact remittance and owner review list; 120 accepted local sales tested, shared cash coexistence.
- [ ] Wire actual React Native SQLite outbox and secure device key storage to unified offline endpoint; offline PIN/grant proof and lifecycle, locally enforced limits, unuploaded/revoked-device and exception reconciliation, grant retirement and catalog rotation.
- [ ] Reconcile offline shift/float, inventory/recipe cost, posting period, cash variance; add migration and backup reconciliation; native build/device tests; all 186 product acceptance NOT_RUN.
- Next DEV 0.90.10 — Native Offline Lifecycle & Reconciliation; production NO-GO.

## DEV 0.90.8 — PARTIAL
- [x] Scoped recovery status/request, independent manager review, durable namespace fence, native recovery source and synthetic CLI; concurrent cash and waiter writes tested.
- [ ] Actual Android/iOS build, full framework typecheck, device secure storage/offline authentication, offline queue and authoritative local-ledger ingestion, native variants/modifiers/member/voucher.
- [ ] Recovery review UI, revocation/restore reconciliation, database migration, cash-in/out, physical LAN/hardware and all 186 product acceptance cases.
- Next: DEV 0.90.9 offline cash ingestion contract and native build gates; retain NO-GO.

## DEV 0.90.7 — PARTIAL
- [x] Dedicated native unified source, pure transport, SQLite adapter, ADB reverse runner, 11 protocol tests, P0 acceptance preparation.
- [ ] Actual dependency install/lockfile, full native typecheck, Android build and UI, Expo SQLite durability, iOS build.
- [ ] Resolve rejected pending commands with explicit status/manager workflow; native enrollment/secure storage/offline PIN; unified variant/modifier, membership/voucher, shift cash-in/out, refund, reprint.
- [ ] Integrate local POS offline ledger and sync into authoritative runtime; physical LAN, PostgreSQL/RLS, direct browser and all 186 product acceptance. No production release.

## DEV 0.90.6 — PARTIAL
- [x] Shift-level partial handover, independent approval, final shortage/excess journal, strict guards, owner UI, regression.
- [ ] Cash-in/out during open shift, physical float custody and shortage below opening, reversals/refunds, authorized reprint, production migration.
- [ ] Prioritize native build and first P0 product acceptance; full operational UI/browser, PostgreSQL/RLS and physical hardware remain gates.

## DEV 0.90.4 — PARTIAL
- [x] Cash shift open/close, scoped sale association, variance review, exact remittance guard, cashier/manager lab UI, shift command audit and idempotency.
- [ ] DEV 0.90.5: user/device management UI, supervisor void/reprint, shift cash movements/float accounting, variance journals and partial remittance, native integration.
- [ ] Fresh profile v2 only; migration, real browser storage/locks, operational offline/native and product acceptance remain unverified.

## DEV 0.90.3 — PARTIAL
- [x] Polling list views, membership/voucher cash checkout, actor/device-scoped receipt history, persistent browser mutation journal source and simulated fresh-tab recovery.
- [ ] DEV 0.90.4: user/device management UI, shift/cash reconciliation, supervisor cancellation/reprint, native integration and real acceptance gates.
- [ ] Verify real Web Locks, browser storage and direct network, no unresolved command overwrite on browser lifecycle.
- [ ] 186 acceptance NOT_RUN; all prior blockers retained.

## DEV 0.90 — PARTIAL
- [x] Unified synthetic SaaS + cash operations runtime; atomic activation, tenant isolation, suspension admission guard and existing order drain; audit 67 requirements / 186 acceptance scenarios.
- [ ] DEV 0.90.1: dynamic tenant-aware operator/owner/cashier workflow, live browser acceptance, persistent command recovery, unified local/direct POS settlement, multi-tenant payment adapter, migration/backup recovery.
- [ ] All P0 release gates: Android/iOS actual build, physical LAN/offline, PostgreSQL RLS, full framework lockfile/CI, live browser, security/UX acceptance; all 186 acceptance cases remain NOT_RUN.

## DEV 0.85 — PARTIAL
- [x] Synthetic separate control plane, atomic identity provisioning and trial, fixed plans, active resource quotas, owner subscription, simulated billing, operator CLI, tenant isolation and regression.
- [ ] Named operator accounts, MFA/RBAC, browser operator UI, real provider billing, plan pricing/version migration, resource lifecycle/recovery, operational tenant provisioning and entitlement enforcement with safe existing-transaction continuation.
- [ ] DEV 0.90: prioritize unified runtime, gap audit, real acceptance mapping and execution, migrations, native/Next/PostgreSQL/live browser, production security and all previous gates.

## DEV 0.80.1 — PARTIAL
- [x] Local synthetic payment intent, signed events, idempotent reconciliation, simulated clearing, finance review lists.
- [ ] Real PSP abstraction/QRIS sandbox, verified provider status polling and cancellation, payout/fee/reversal, digital vouchers and loyalty, mixed tender/refund, automatic receipt queue, scanner/display and hardware physical QA.
- [ ] DEV 0.85 Commercial SaaS: tenant onboarding, subscription lifecycle, plans/entitlements, merchant administration and synthetic billing.
- [ ] Preserve all previous unresolved production/native/186 acceptance gates.

## DEV 0.80 — PARTIAL
- [x] ASCII ESC/POS kitchen and settlement formatters; one-shot authenticated worker; TCP loopback; conservative outcomes and supervisor recovery.
- [ ] Physical printer/USB/Bluetooth, receipt queue, cash drawer, scanner, display, discovery, station ACL, production recovery.
- [ ] DEV 0.80.1 payment sandbox/verified provider abstraction; no real provider integration yet.
- [ ] Native/framework/PostgreSQL/live browser/186 acceptance gates and all previously listed gaps.

## DEV 0.70.1 — PARTIAL
- [x] Fixed/percentage voucher eligibility, single-voucher rule, quote, atomic redemption, net loyalty earning, owner UI.
- [ ] Monetary loyalty redemption/accounting, voucher reversal/refund, targeting, digital menu and QR ordering, native cashier integration.
- [ ] Production migration, native/framework/PostgreSQL/live browser and 186 acceptance gates.
- Next DEV 0.80 Hardware & Integration; retain all gaps.

## DEV 0.70 status — PARTIAL
- Implemented: pseudonymous membership, paid-sale history and non-redeemable points, owner UI, outlet scope.
- Next DEV 0.70.1: promotion eligibility, voucher reservations/consumption, audited discount and tax calculation, loyalty redemption accounting/reversal, privacy lifecycle and native checkout, digital menu/self-order foundation. Preserve existing blockers.

## DEV 0.60.1 status — PARTIAL
- [x] Owner Lab multi-line PO, base recipe editor, menu item editor, transfer, stock opname, supplier invoice/payment request UI.
- [x] Granular action routes for supported PO, transfer, count and invoice workflows; stock opname in approval center.
- [x] CSV loaded filtered rows and journal period filter; responsive desktop/mobile DOM QA.
- [ ] Full catalog collections, variant/modifier recipe editor, multi-line receiving, procurement return/cancellation forms, complete outlet switching and access discovery.
- [ ] Server-side paginated full reports/period financial statements, typed XLSX, durable safe command recovery across refresh.
- [ ] Live browser HTTP, Next.js migration, native Android/iOS, PostgreSQL, production security and all 186 acceptance tests.
- Next DEV 0.70 Customer & Growth (isolated development pending integration gates).

# Master TODO — DEV 0.02 baseline
- [x] DEV 0.01 desk research baseline (carry evidence; hands-on audit open)
- [x] DEV 0.02 product, screen, permission, financial/state and QA specification draft
- [ ] Review PRD and validate assumptions with pilot restaurant; confirm P0 quick-service/full-service boundaries
- [x] DEV 0.03 draft ERD, domain aggregates, PostgreSQL/SQLite schema, sync protocol, authority epochs, API/OpenAPI, threat model, migrations, test data contracts
- [ ] DEV 0.04 Android/iOS builds, 1000 sale offline POC, LAN partition, printer physical, storage failure and recovery
- [ ] DEV 0.05 Figma design system, responsive screens, accessibility review, user workflow prototype
- [ ] DEV 0.06 monorepo and test infrastructure; Windows setup scripts
- [ ] DEV 0.07 auth/tenant/outlet/device/RBAC
- [ ] DEV 0.08 durable outbox, sync and local hub foundation
- [ ] DEV 0.09 master data and pricing
- [ ] DEV 0.10 core POS and shift/cash minimal, receipts, basic reports, validated pilot gates
- [ ] DEV 0.20 tables and waiter; full-service pilot only after hub/kitchen ticket validation
- [ ] DEV 0.30 KDS
- [ ] DEV 0.40 inventory/recipes; procurement P2 staged
- [ ] DEV 0.50 cash/finance and reconciliation depth
- [ ] DEV 0.60 web back office and owner reporting
- [ ] DEV 0.70 CRM and digital ordering
- [ ] DEV 0.80 hardware expansion and verified external payments (minimum printer earlier)
- [ ] DEV 0.85 SaaS billing/entitlement as needed for paid launch
- [ ] DEV 0.90 full regression, security, resilience, device matrix
- [ ] DEV 0.95 production readiness, support, legal, privacy, backups
- [ ] DEV 0.99 release candidate, pilot/UAT, stores
- [ ] V1.0 commercial release

No coding/test execution during DEV 0.02. Source repository not yet created. Open: brand clearance, direct competitor audit, restaurant interviews, hardware, local tax/privacy/PJP review, precise performance hardware, approval thresholds. Track version and requirement/test IDs in all future releases.

DEV 0.03: schema/contract design baseline, 24 desktop/static checks passed; PostgreSQL/RLS, native and service-level tests remain open. DEV 0.04 is next.

DEV 0.04: desktop subset implemented and 39/39 tests passed, native source drafted. Gate remains PARTIAL. Close N01–N15 as applicable; add native fault instrumentation, secure identity and full schema integration. DEV 0.05 design system/Figma may proceed in parallel, but native/LAN/printer evidence is a blocking gate before production feature integration/pilot. No prior product QA statuses changed.

DEV 0.05 PARTIAL: interactive portable browser mock, tokens, routing & component contracts, screenshots and 67-requirement UI traceability delivered. 50/50 injected Chromium UI checks, 39/39 POC regression. Still open: select Figma workspace; build native Figma variables/components and frames; design remaining PRD screens and error/role/approval flows; real-origin browser reload/persistence; hands-on usability and native accessibility/device testing. Proceed DEV 0.06 foundation with these explicit gates and no product acceptance status changes.

DEV 0.06 PARTIAL: workspace source, native cashier/checkout with shared POC, local schema versioning, role route scaffolds, token-based native controls, Nest liveness/readiness, three-table Prisma migration, PostgreSQL Compose, Next backoffice, Windows scripts, CI source. 67/67 desktop tests; strict domain and syntax check pass. npm registry unavailable; full framework/native/DB build, migration and integration unverified. No lockfile, production auth, RLS, full schema or actual cloud transaction API. Carry physical/UX/Figma gates. Next DEV 0.07 auth/tenant/outlet/device/RBAC only after dependency setup is verified or continue source with explicit blocked status; no production data.

DEV 0.07 PARTIAL: 118/118 desktop tests; identity service, PostgreSQL migration/RLS source, web admin and native online login source, offline PIN desktop proof. Open: npm/framework/native build, actual PostgreSQL/RLS, secure device enrollment, native PIN/keystore, custom roles, credential lifecycle, UI regression, authenticated transaction sync, shared-terminal DB, physical hardware/Figma. Next DEV 0.08: durable scoped outbox and authenticated cloud/hub synchronization; do not enable old simulator sync on identity-bound mobile data. Preserve all 186 NOT_RUN acceptance statuses.

DEV 0.08 PARTIAL: 141/141 desktop, signed cash-only scoped push/pull source, SQLite outbox retry/mirror, NestJS controller and PostgreSQL migration/RLS source, 10,000 offline additional sale checkpoint verified via loopback HTTP. Pending: native signing/keystore and offline PIN, automatic native scheduler, key recovery and revoked-user backlog reconciliation, actual PostgreSQL/Nest execution, authenticated LAN hub/handoff and real network partition, master data pull/catalog price verification, conflict resolution UI, physical devices/printers and all 186 acceptance cases. DEV 0.09 next: master data, pricing versions, catalog APIs and local cache; keep DEV 0.08 gates open.

DEV 0.09 PARTIAL: 184/184 desktop, 43 catalog tests, per-outlet versioned master catalog + CSV upsert + SQLite cache, tagged historical quote verification, Next.js catalog UI and native POS source, migration/RLS source. Remaining: normalized entities/retention, bundle/XLSX/import-export, conversion, price inheritance, field/route UX, real framework/device/PostgreSQL tests, native PIN and signing, strict catalog requirement and historical authority. Next DEV 0.10: Core POS (quantity/edit/order state, hold/recall, split/merge, cash shift, partial/mixed tender, void/refund, receipts, local persistence). Carry previous gates; no PRD acceptance promotion.

DEV 0.10 PARTIAL: local POS single cashier, draft CAS/persistence, catalog quote validation, dine-in/takeaway/delivery labels, hold/recall, unpaid void, full cash with shift linking, cash in/out, close/variance and history/receipt source. 38 new POS checks. Remaining: submitted order amendment, discount/approval, split/merge, partial/mixed tender, refund, shared tables and authenticated Hub, signed shift/void/cash movements and native sync, lost-response recovery for submit/movement, legacy migration/reconciliation, versioned local schema and all native/framework/PostgreSQL/hardware/UI gates. Suggested next DEV 0.10.1 closes core financial/operational gaps before DEV 0.20 (do not skip); 186 product acceptance NOT_RUN.

DEV 0.10.1 PARTIAL: 272/272 desktop; advanced local amendment/split/merge/cash installments/ledger, test-only approved discount/manual external/cash refund, local typed journal and draft replay. Open: real approval, nominal split, rounding allocation, zero total, discounted split/merge, reversal of unpaid partial bill, item/tax refund allocation, legacy refund, signed typed server sync including shift/cash/void, actual native/framework/PostgreSQL and all prior gates. Next DEV 0.10.2 financial integration gate (before shared-table pilot); DEV 0.20 table/waiter follows. 186 product acceptance NOT_RUN.

DEV 0.10.2 PARTIAL: 310/310 desktop (38 new). Authenticated desktop signed approval grant and atomic single-use consumption, signed incremental journal quarantine, local unified shift report + 2 native route sources, deterministic allocation helper. Still open: protected issuer transport/key lifecycle, native approval, authoritative advanced event validation/projection + shift events and reconciliation, allocation wired to nominal/rounded split/refund, partial reversal, legacy refund, external provider, all runtime/hardware/PRD gates. Next DEV 0.10.3 close financial projection/allocation gates before shared-table pilot; DEV 0.20 table/waiter can be prototyped local-only with explicit authority constraints. All 186 PRD acceptance NOT_RUN.

DEV 0.10.3 (PARTIAL): semantic projection replay against independent receiver baseline, approval evidence, and allocation preview (33 new tests, 343/343 desktop regression). No production ACK or changes to native sync. Remaining: signed lifecycle and authoritative baseline, allocation ledger/reversal, approval transport/time, conflict workflow; close framework/native and PostgreSQL gates. Next prioritize native build/QA recovery (DEV 0.10.4) and allow local-only table prototype in parallel once authority boundaries clear. All 186 PRD acceptance tests remain NOT_RUN.

## DEV 0.10.4 — Integration gate before DEV 0.20
- [x] Diagnostic and explicit dependency configuration source; desktop regression 359/359.
- [x] Initial signed lifecycle bootstrap lab linked to financial projection; 186 PRD acceptance case traceability draft.
- [ ] On Windows run diagnostics, npm install/lockfile, Expo check, full framework typecheck/build and JS export, PG migration/direct runtime RLS and API smoke.
- [ ] Actual Android development build + manual native smoke with synthetic data, then iOS on macOS. Fix observed defects before table/waiter feature expansion.
- [ ] Finish production lifecycle/financial sync and secure native keys/PIN; authority and reconciliation; allocation/reversal backlog. All 186 exact acceptance cases NOT_RUN.

DEV 0.10.5 PARTIAL: 372/372 desktop (13 bridge tests); loopback SQLite integration bridge + Android-specific setup runner, actual HTTP startup and strict production smoke gate verified. Full framework, Android/iOS, Windows and PostgreSQL remain unverified; registry EAI_AGAIN. Native gate remains NEXT; do not advance DEV 0.20 merely because desktop tests pass. Follow docs/NATIVE_BRIDGE_DEV_0105.md and previous native gate checklist; all 186 PRD cases remain NOT_RUN.

DEV 0.10.6 PARTIAL: isolated mobile-only npm staging, checksum drift verification, explicit ADB/bridge preflight, Windows script sources. 20 new desktop tests. Native gate still BLOCKED in this environment (registry DNS EAI_AGAIN, missing SDK/ADB); verify Windows SETUP_ANDROID_ISOLATED and actual Android execution with synthetic data before DEV 0.20 shared table/waiter feature expansion. All 186 acceptance cases NOT_RUN. Do not repeat infrastructure-only iterations without new runtime evidence.

DEV 0.20 PARTIAL: local-only table assignment/move/release + authenticated waiter request lab (41 new checks, 433/433 desktop). Explicitly overrides previous sequencing to permit isolated prototyping while native gate remains blocked. No shared table pilot. Next DEV 0.20.1: authenticated Hub, authority epoch, safe request acceptance and handoff, conflict reconciliation and physical LAN/native tests. DEV 0.30 KDS after order/ticket authority. Carry all previous financial, framework, hardware, Figma and product acceptance gates. All 186 acceptance cases NOT_RUN.

DEV 0.20.1 PARTIAL: 461/461 desktop (28 new). Isolated shared authority HTTP lab with atomic request handoff, epoch fencing in one DB, supervisor unpaid void, quote verification, rollback and concurrent request tests. No physical LAN, cross-host authority transfer, settlement or native integration. Next DEV 0.30 isolated KDS prototype; preserve all native, financial, security, PRD and integration gates.

DEV 0.30 PARTIAL: isolated KDS prototype, automatic station tickets in shared acceptance transaction, versioned routing, transition authorization/epoch/idempotency, void cancellation, history, KDS and waiter service native source, synthetic kitchen runner and demo. Next DEV 0.30.1: additional order tickets and cancellation/re-fire, printer job/outbox and delivery acknowledgment (no physical success claims), station configuration/assignment and pagination, native KDS/physical LAN gates. DEV 0.40 inventory/procurement follows. All earlier financial/native/security/PRD gates remain open, 186 exact acceptance cases NOT_RUN.

DEV 0.30.1 PARTIAL: 508/508 desktop (20 new). Atomic add-on waiter handoff, delta station tickets, durable print intents, claim/resolve/manual marked copy, cancellation intents, all-time station performance API. Remaining kitchen work: partial cancellation/re-fire, station ACL, configurable SLA and pagination, worker/physical printer and uncertain delivery recovery, migration, native UI and testing. Next DEV 0.40 Inventory & Procurement isolated prototype (stock ledger, recipes, supplier purchase and receiving); carry open shared settlement, production integration and 186 acceptance cases NOT_RUN.

DEV 0.40 PARTIAL: 534/534 desktop (26 new), isolated inventory API and kitchen integration; immutable stock/recipe snapshots, basic conversion, partial PO receiving, COUNT/WASTE, low stock and latest receipt cost estimate. Next DEV 0.40.1: procurement approval/cancellation, supplier returns, stock count session, transfer with in-transit ledger, valuation and inventory reporting, direct POS consumption and back office UI. Preserve open prior financial/shared/native/PG/physical LAN/printer gates. All 186 acceptance NOT_RUN.

DEV 0.40.1 PARTIAL: 560/560 desktop (26 new), strict procurement approval/cancel/return, transfers in transit, reviewed count batches, moving-average valuation + known/unknown cooking cost report; seeded two-outlet HTTP demo replay. Open: actual inventory UI, direct POS, production batches/yield, lot expiry, partial transfers and loss, AP/credit accounting, reporting/checkpoints, PostgreSQL/cloud/native and all prior gates. Next DEV 0.50 Cash & Finance isolated prototype: expense and payable ledger, supplier receipt/return reconciliation, cash flow and reporting; do not equate lab valuation with GL. 186 PRD acceptance NOT_RUN.

DEV 0.50 PARTIAL: 586/586 desktop (26 new). Finance profile with fixed COA, balanced immutable journal, treasury cash, independent expense approval, receipt/GRNI/AP matching, partial supplier settlement, inventory valuation posting, cash flow and cumulative trial balance. Next DEV 0.50.1: finance completion (shared order settlement and revenue recognition, POS reconciliation, invoiced supplier return/credit note, payment maker-checker, correction/reversal, period-filtered reporting and consolidation). Then DEV 0.60 Back Office & Owner. All native, PG, hardware, sync, security and exact 186 PRD acceptance gates remain open.

DEV 0.50.1 PARTIAL: 611/611 desktop (25 new), shared full-cash served-only settlement, provisional sales/tax/service posting, drawer clearing remittance, supplier payment maker-checker and cumulative provisional balance sheet/operating result. Open: legacy local POS ingestion, shared shift/partial/mixed/refund/reversal, credit notes, tax/accounting policy, period reporting/consolidation and all native/PG/cloud gates. Next DEV 0.60 Back Office & Owner: integrated lab workspace with separated routes, real default fetching, permission-aware UI, master data and report coverage, browser QA where possible. All 186 exact acceptance cases NOT_RUN.

DEV 0.60 PARTIAL: owner lab HTTP + operational browser source, read and selected mutation routes, scoped supplier list, 13 actual HTTP checks and 31 injected DOM checks. Open: real-origin browser E2E, production Next.js integration, complete multi-line forms, recipe/catalog/transfer/count/invoice mutations, reports with periods and exports, pagination, persistent ambiguous commands, native and PostgreSQL gates. All 186 exact product acceptance cases NOT_RUN. Next DEV 0.60.1: Back Office Completion & operational browser E2E before CRM.

## DEV 0.90.1 status — PARTIAL
- [x] Unified tenant-aware owner shell and login (HTTP + fixture DOM evidence)
- [x] Basic catalog setup and local synthetic merchant onboarding CLI
- [x] Unified SQLite snapshot, verification and non-overwriting restore (lab)
- [ ] Unified cashier/waiter/KDS workspaces and device enrollment UI
- [ ] Local POS/sync integration with authoritative finance ledger
- [ ] Multi-tenant digital provider; operational entitlements
- [ ] Persistent command recovery, schema migration, restore cutover and disaster recovery
- [ ] Native build, live browser E2E, PostgreSQL/RLS, hardware and 186 product acceptance tests
Next: DEV 0.90.2, operational workspace and integration. 726 backend and 79 DOM PASS, release NO-GO.

## DEV 0.90.2
- [x] Operational web lab shared cash flow, device login, table state, waiter form, KDS, checkout, same-tab command recovery source, setup runner and HTTP QA.
- [ ] Direct browser acceptance, native build, offline/real device workflows, real device enrollment UI, authenticated operational polling, durable cross-restart command recovery, payment/refund/shift/receipt management UI.
- [ ] DEV 0.90.3: operational hardening and P0 acceptance preparation; no production readiness until physical/native/system gates actually pass.

## DEV 0.90.5 status — PARTIAL
- [x] Staff creation and role change, device enrollment/revocation UI and scoped audit list (HTTP + fixture DOM).
- [x] Shift/cash/print guards on role change and revoke; supervisor void backend and fixture DOM; read-only receipt detail.
- [ ] Password reset, user disable/access removal, membership revision, durable owner command recovery.
- [ ] Cash-in/out, cash shortage resolution, partial remittance, variance journal, physical receipt reprint.
- [ ] Complete operational bridge regression (7/12 completed), actual browser/native/PG gates, 186 acceptance.
Next DEV 0.90.6: cash control and financial exception resolution; prioritize native integration and release blockers.

## DEV 0.90.17 — Native build gate (PARTIAL)
Separate bundled Android acceptance profile (`id.tavora.offlineqa`), explicit lock bootstrap and verified build/install/observation runner. See `docs/NATIVE_BUILD_GATE_DEV_09017.md`. SDK/registry/ADB and native acceptance remain blocked; no APK. Server profile v10 unchanged; server-signed expiry and key rotation deferred.

## DEV 0.90.21 — PARTIAL
- [x] Separate shared QA package, build stage, fixed loopback profile, APK evidence and regression tests.
- [ ] Actual lock bootstrap, SDK/ADB, framework check, build, device acceptance (14 offline and 15 shared), 186 product acceptance.
- [ ] Full regression, receipt detail, supervisor void and polling. Production NO-GO.

## DEV 0.90.22 — PARTIAL
- [x] Scoped historical receipt detail and labeled native share-copy source; no physical printing.
- [x] Supervisor native void with reason, confirmation, version/epoch, response binding and recovery; 61 focused tests passed.
- [ ] Native runtime, full regression, physical receipt print queue, real device cases and all 186 product acceptance.
- Next: DEV 0.90.23 — KDS polling and sync; native build remains release blocker.

## DEV 0.91 — audit-only checkpoint
- [x] 67 requirement and 186 case mapping, route inventory, ordered closure gates; fresh 936/936 Node regression.
- [ ] Android build/device acceptance, integrated P0 closure, real browser, PostgreSQL/RLS, hardware, iOS and all formal acceptance.
- Next: B01/B02 native gate; in parallel B03/B04/B06 source/lab gap closure. See docs/RELEASE_GATES_091.md. Runtime stays 0.90.27.

## DEV 0.92.3 — Integrated POS workflow (increment 1, PARTIAL)
- [x] Served unpaid move, scoped CAS/epoch/idempotency, current table projection and web cashier route.
- [ ] Active kitchen moves, occupancy-bound waiter drafts, native UI, live browser acceptance.
- [ ] Durable cashier draft, hold/recall, split/merge, partial void.
- [ ] Android build, device acceptance and all 186 formal acceptance.
Next: complete shared order allocation model and cashier workflow; production NO-GO.

## DEV 0.92.3 increments 2–3 — PARTIAL
- [x] Cash split at checkout, 2–8 groups API / two groups web.
- [x] Combined cash checkout, 2–8 original served orders, atomic batch and original receipts.
- [ ] Persistent open-order merge, sequential partial payment, group/batch refund, native UI, live browser.
- [ ] Partial item void, durable cashier draft, hold/recall; Android build and all formal acceptance.
Next: partial item void with explicit kitchen/stock state guard. Production NO-GO.

## DEV 0.92.3 increment 4 — PARTIAL
- [x] Served unpaid partial quantity/line correction, supervisor role and version guard, historical total, immutable command history, consumption retained, web form source.
- [ ] Pre-preparation/active kitchen void, zero-bill write-off, add after partial correction, waste disposition/reclassification, independent approval, native UI and live browser acceptance.
- [ ] Durable cashier draft and hold/recall, permanent merge and sequential split, remaining financial/hardware/production gaps.
- [ ] Android build and 186 formal acceptance. Next: durable cashier draft and hold/recall. Production NO-GO.

## DEV 0.92.3 increment 5 — PARTIAL
- [x] Dedicated offline cashier draft, CAS, atomic order handoff, replay, confirmation, shift-close guard (Node SQLite/HTTP + native source).
- [ ] Named hold/recall with multiple carts, shared cashier draft, durable payment input, actual device build and acceptance.
- [ ] Remaining table/split/merge/void gaps; finance, hardware, production backend and 186 formal acceptance. Next: dedicated hold & recall lifecycle. Production NO-GO.


## DEV 0.92.4 increment 2 — PARTIAL
Active drawer refund implemented in strict shared lab; pending direct drawer operating expense, maker-checker transfers, opening float, offline cash, physical/browser/native acceptance.

## DEV 0.92.4 increment 3 — PARTIAL
- [x] Strict shared drawer operating expense request, category, evidence reference, independent approval/rejection, expense journal, balance/float guard, pending close guard, net handover and report; web source.
- [ ] Actual attachment verification and storage; cashier/device initiation, native UI, interactive browser, offline expense, approval fund reservation, physical payout confirmation separation.
- [ ] Independent maker-checker cash transfers, opening float accounting, offline cash movement, remaining financial acceptance; production NO-GO.

## DEV 0.92.4 Increment 4 — Transfer approval (PARTIAL)
- Opt-in permanent outlet maker-checker, immutable command-backed reservations, review, shift closing guard and reconciliation. 143/143 focused regression; see docs/TRANSFER_APPROVAL_DEV_0924_INC4.md and current QA logs. Browser interaction, native build, formal acceptance, production rollout and opening float accounting remain open.

## BETA 0.1 — accelerated roadmap
- PREP 01 local integrated preview: source + HTTP tested.
- PREP 02 core web UX improvements: see docs/BETA_PREP02_UI_UX.md.
- PREP 03 hardware and Android build (actual APK, printer proof required).
- PREP 04 critical QA, device acceptance and bug fixing.
- BETA 0.1 closed early access, after blockers resolved. Advanced accounting and extended features deferred.

## Beta PREP 04
- [x] Critical targeted HTTP/SQLite QA and browser bridge workflow.
- [x] Startup port-conflict fix and local tester package.
- [ ] Host Windows/manual smoke before distribution to invited testers.
- [ ] Native APK, actual offline device and printer QA; production NO-GO.

## Early Access 02
Customer menu integrated into existing waiter request flow; local synthetic beta. Next: smoke test Windows + user feedback, real QR/table authorization and LAN deployment only after separate security review. Android build still blocked.

## Early Access 03
- Customer catalog imagery, responsive cards, local fallbacks and seeded stock recipes implemented; see docs/BETA_EARLY_ACCESS_03.md.
- Next: feedback-driven customer/ops/back office improvements; real LAN/QR and Android acceptance still pending.

## EA05
- [x] Customer design language and new local artwork; critical and browser bridge checks.
- [ ] Adapt cashier, waiter, KDS and back office to operational design system; native build and LAN acceptance.

## EA09
- [x] Opt-in isolated rich history, actual seven-day shared gross trend, settlement timestamp, cashier visual request entry. Critical 70/70; HTTP bridge 4/4.
- [ ] Individual finance/inventory UX depth; richer non-sales datasets; native build, Windows smoke, physical printer and full acceptance.

## Beta EA12 (partial)
- [x] Web workspace navigation icon consistency and shared screen styling.
- [x] Expense/refund status summaries and filters; focused actual HTTP/SQLite bridge QA.
- [ ] Menu image management, expanded catalog/history, global loading/feedback components, broader individual screen audit.
- [ ] Windows, APK and physical offline/hardware acceptance.

## EA22 follow-up
- [x] Cutout scale/position/shadow, asset reuse and engine diagnostic.
- [ ] Verify rembg model inference on real complex food photos and Windows.
- [ ] Manual mask refinement, safe asset garbage collection, native synchronization.

## EA23 follow-up
- Verify AI inference on complex food photos on an installed environment; preserve original option.
- Safe reference-aware asset cleanup and manual mask refinement remain pending; no automatic deletion.
- Continue dedicated workspace visual refinements and native/Windows acceptance, keeping local beta usable.
