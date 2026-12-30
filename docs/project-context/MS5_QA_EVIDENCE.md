# Mega-Sprint 5 — Independent QA evidence

**Starting candidate** 994ffde3083bea3ce08156c179d4e62aab4e0e7e, work/v1-iteration-02-local-hub, clean and equal to origin after fetch. Commercial HOLD, Production NO_GO.

## Independent test results

- Windows Node 22 consolidated regression: 45/45 unique Node test cases (38 original hub/core/sprint2/sprint3, 2 MS4, 1 live mobile integration, 4 mobile). Subsequent focused mobile regression repeats the same 5 cases; count once.
- Baseline 38/38 and 7/7 supplementary cases passed before changes; the new receipt assertion then failed with actual RCP-ORD-0001 versus authoritative RCP-00001. Retest reconciled receipt, cash tender, change and item totals. Explicit isolated fixture: IDR 38,000 product, 1,900 service, 3,990 tax, 43,890 due, 50,000 tender, 6,110 change. Owner payment report now uses authoritative method summaries, and revenue field uses net product sales. No accountant approval inferred.
- Real Windows Hub/BFF and Chromium: guided bootstrap, blank/unconfigured tax/service inputs with required validation, category create/edit/archive/restore, item creation and visible customer catalog, logout/invalid login/successful login. Seven views at five widths (360, 390, 768, 1280, 1440), 35 captures with no document horizontal overflow and no JS page errors in the final bounded run. Rapid repeated navigation earlier hit the existing global rate limiter; retained separate error screenshot. This is owner-scoped UI evidence, and does not establish independent role-by-role workflow or visual parity.
- Installer: local original build failed because Windows PowerShell Archive module would not load. Updated built-in .NET ZIP path built an unsigned IExpress EXE, 897,024 bytes, SHA-256 a9b42358e1a799b87ed49b37b20fc991e0ab52288210077772c3db7e590af7c8 (local fixture build before later source-only mobile receipt changes; CI rebuild pending). Staged install script tested under isolated LocalAppData, guided bootstrap from installed files, upgrade unchanged database SHA-256 65d588c6bb12777afc8b6912e4a116e80e8cb52fb3c3471e914409344b7601d9. Pre-existing inherited ACL rejected, exit 1, ACL unchanged. Alternate D: staging install could not set ACL; fail-closed. Actual EXE interactive launch, shortcuts, browser automatic opening and signed reputation were not run.
- Existing negative tests cover auth, expiry, scope, ACL, malformed JSON/UTF-8, session revocation, concurrency, financial rollback/replay, policy activation, BFF host/origin/CSP, TLS simulation, media validation, backup/restore and simulated printing. This is related automated evidence; no external security sign-off.
- Syntax check Hub, Web and installer, strict TypeScript on mobile engine and contract PASS. Mobile full-project typecheck, Expo verification/export and native APK execution not rerun locally. npm audit --package-lock-only reports 3 moderate findings in expo / @expo/fingerprint / minimatch; no dependency change exercised. Dedicated starting-candidate CI Local Hub 52581051841 and release artifacts 52581051933 both succeeded (queried once); new candidate requires fresh CI.
- Frozen rc114 tree hash at starting HEAD: 8261992181261bbde1be60c1cc660203fd8e7d7f. No RC114 changes.

## Defect register

| ID | Severity | Reproduction / actual | Correction and retest |
|---|---|---|---|
| MS5-01 | P0 | Mobile reads summary list then fabricates paid receipt number, tender/change, and item/financial components | Scoped detailed order response, actual immutable receipt and tender fields, authoritative payment report; focused integration regression passes. Existing summary API preserved. Native receipt view distinguishes Hub receipt from QA simulation. |
| MS5-02 | P1 | Web category form could only create, no rename/archive/restore controls | Existing versioned catalog mutation reused with explicit status selector. Live Chromium CRUD and ordering visibility pass. |
| MS5-03 | P1 | New financial draft form prefilled 10% tax and 5% service without configured policy | Explicit blank required inputs until existing draft supplies values. Chromium proves missing-rate validation. Activation remains controlled by Hub. |
| MS5-04 | P1 | Windows installer build failed at Compress-Archive module loading | Built-in .NET ZIP creation/extraction with unique extraction path. Local EXE build succeeds; actual interactive launch is open. |
| MS5-05 | P0 | Installer reapplied owner/DACL to an existing private directory on upgrade | New directory receives private ACL; pre-existing owner/inheritance/principals and reparse point checked, unsafe ACL rejected unchanged. Clean install and upgrade byte-hash checks pass. |
| MS5-06 | P0 | Live mobile customer/waiter/cashier screens still reference SIM_MENU, SIM_TABLES and synthetic tax/service constants; live UI cannot be regarded as complete merchant catalog | OPEN. Requires end-to-end authoritative catalog/quote/table/brand wiring and UI workflow regression. Receipt mapping fixed separately. |
| MS5-07 | P1 | Rapid 35-view navigation with repeated API reads hits 120 request global limiter; error pages reproduced | OPEN. Preserve throttling; measure actual concurrent-terminal workload and design scoped quota/recovery before adjusting security policy. Final screenshot run resizes in-place. |
| MS5-08 | P1 | Live mobile localServiceRequests and heldCarts remain in-memory, not durable authoritative multi-terminal behavior | OPEN. Requires domain and screen integration with scoped persistence and retry contracts. |
| MS5-09 | P1 | Mobile dependency audit shows three moderate transitive findings | OPEN. Vendor-compatible dependency review and approval required before changing lockfile. |

## Acceptance traceability and limits

The existing CP49 historical evidence matrix is preserved. V1_ACCEPTANCE_EVIDENCE_MS5.csv has 186 unique canonical formal cases: 1 PASS_AUTOMATED (QA-X-028), 11 PARTIAL with supporting current tests, 174 NOT_RUN. This is **0/67 fully verified requirements** and **0/186 formally accepted**. Independent human UAT remains **0/66**. Browser and integration tests offer UAT-supporting evidence, without completing any human UAT case. The 30 feature rows and 12 preservation rows now include independent MS5 status. Historical engineering FULL/PRESERVED claims are not independent certification. No visual score issued.

Current gaps include incomplete distinct-role browser checkout/approval/shift and back-office CRUD/recovery tests; uploaded-image UI, native device images and pairing; Android exports, full dependency/type verification and native TLS; property-based financial verification and audit of all 186 exact scenarios; bounded endurance/physical printer and independent security review. No production activation, actual customer data, package baseline modification or dependency upgrade.

## Reproduce

- From branch root with Node 22: node --test apps/production-local-hub/tests/*.test.mjs apps/production-mobile/tests/mobile.test.mjs (Windows PowerShell users can use npm --prefix apps/production-local-hub test, then npm --prefix apps/production-mobile test).
- npm --prefix apps/production-local-hub run check; node --check apps/production-web/app.js; node --check scripts/build-windows-installer.mjs
- python -B tests/v1-web-qa.py D:/AI/Projects/tavora-ms5-browser (existing Python Playwright and Chromium needed).
- node scripts/build-windows-installer.mjs <fresh-external-directory>; tests/v1-installer-qa.ps1 -PackageDirectory <built-directory>.
- npm audit --package-lock-only --json (from apps/production-mobile).

Local evidence: D:/AI/Projects/tavora-ms5-final.log, tavora-ms5-repro.log, tavora-ms5-mobile-final2.log, tavora-ms5-mobile-audit.json, tavora-ms5-installer-final.log; D:/AI/Projects/tavora-ms5-browser/browser-verified.log and 35 PNGs plus rate-limit-evidence.png. No operator databases or operator credentials committed. Screenshots and logs remain external to the repository.

## Owner smoke checklist (after unresolved automated blockers and new CI are addressed)

1. Samsung QA APK install and restart (10 min): verify QA profile switcher and each role navigation, keyboard, safe areas, actual persisted local state. Production APK must be tested separately against a paired Hub without QA controls or synthetic merchant data.
2. PC-to-Samsung LAN pairing (15 min): verify QR/pairing bundle, actual device certificate and SPKI pin, reject wrong pin, reconnect after Wi-Fi interruption, observe same committed order exactly once.
3. Physical ESC/POS printer and drawer (10 min): issue synthetic receipt, unplug printer, verify payment stays settled, reconnect and authorize marked reprint; confirm drawer opens only for authorized actions.
4. Human visual/usability review (15 min): inspect customer, waiter, KDS, cashier, manager, owner workspaces at actual device sizes, readable validation and touch targets; record acceptance or specific corrections.
5. Windows actual unsigned installer double-click, shortcuts and launch (5 min): verify correct installed private path and no accidental existing data modification. Unsigned warning expected.

Approximately 55 min physical smoke; formal independent UAT, accountant approval and external security/privacy sign-off remain separate.

## MS5.1 remediation results

Starting HEAD a595dae6af8dbfffd8ee55532fe02d9536aa296d matched clean local and fetched remote. Frozen RC114 tree remains 8261992181261bbde1be60c1cc660203fd8e7d7f. No changes to the mobile lockfile.

| Defect | Current engineering evidence |
|---|---|
| MS5-06 | Scoped display outlet, catalog, metadata, uploaded image access and branding used by live mobile; QA-only static catalog, images, tender presets and shortcuts guarded. Hub performs versioned cart quote using existing exact financial engine; checkout checks catalog and financial version, receipt and historical variant/modifier names from Hub. Live test fetches real merchant image bytes with authenticated headers, compares quote IDR 43,890 (35,000 variant + 3,000 option, 1,900 service, 3,990 tax), cash 50,000, change 6,110, and authoritative receipt. Native on-device UI and TLS remain NOT_RUN. |
| MS5-07 | Reproduced 120-request failure from shared global workload (first live mobile targeted regression also hit 120 authenticated reads). Separate public 120/min, credential 12/min, scoped authenticated read 600/min and mutation 120/min per verified user/device, total 2,400/min ceiling. Denial remains 429 and first-denial audit; exact window reset. Parallel owner/paired waiter workload 160 real table/catalog/order/me reads passes; owner exhausted 600-read budget, waiter and public traffic remain independently accounted; existing credential abuse tests retained. |
| MS5-08 | Additive schema v6, scoped durable customer session/order links, service requests and held-cart journal; explicit customer session retirement, actor-bound replay, role guards and audit. Concurrent two authenticated terminals race resolve/claim, one winner. Claimed held cart available only to claimant for restart recovery, then consumed atomically with order creation; changed payload and second checkout denied, exact replay preserved. Stale auth after restart and foreign outlet/session denied. Logical terminal tests use actual authenticated Hub, not physical devices. |
| MS5-09 | OPEN. npm audit reports three moderate package-level findings: expo 58.1.5 → @expo/fingerprint 0.22.0 → minimatch 10.2.6. npm registry showed 10.2.6 is newest 10.x; latest fingerprint 0.22.0 still declares ^10.2.6; Expo 58.1.5 latest available 58.x. Advisories GHSA-g3hv-75wg-m249 (<11.0.1) and GHSA-c859-jr93-m5j4 (<=11.0.7) cannot be fully remediated within vendor range. No forced installation, unsupported major override, or dependency upgrade. |
| Ubuntu 52698184998 | Actual job logs show three HUB_PRIVATE_PARENT_REQUIRED failures in two files; POSIX mkdir default 0755 under normal umask did not satisfy private parent. Both fixture Private directories now explicitly request 0700; Windows ACL provisioning unchanged. Windows 3/3 targeted passes. WSL not installed and Docker unavailable locally. Fresh Ubuntu matrix must verify after push. |

Windows Node 22 consolidated result **46/46 PASS** after updating synthetic v1 fixture to remove v6/v5 tables and expected CLI schema version to 6. Additional focused post-claim/historical-label changes: **13/13 PASS**; five mobile source/transport tests (one new static fallback guard, **47 unique cases total** counting each case once). Final strict production-mobile project typecheck and both Android Expo exports pass in external copy D:/AI/Projects/TAVORA-ms51-mobile (export-production-candidate, export-qa-candidate). No APK compilation or physical hardware execution locally. Full device/role usability acceptance, accountant policy approval, printer and native TLS hardware verification remain independent release gates.

Logs: D:/AI/Projects/tavora-ms51-consolidated.log, tavora-ms51-final-targeted.log, tavora-ms51-live-final.log, tavora-ms51-rate-final.log, tavora-ms51-fixture-retest.log, tavora-ms51-ts-candidate.log, tavora-ms51-export-prod-candidate.log, tavora-ms51-export-qa-candidate.log, tavora-ms51-audit.json. The existing 186-case denominator and human UAT status are unchanged; exact replay case QA-X-028 gains supporting evidence; no additional case is promoted to formal acceptance.

Commercial HOLD. Production NO_GO. No owner physical QA requested while automated dependency/CI gates remain open.
