# TAVORA V1 — Release Gate & Requirement Traceability Matrix (Mega-Sprint 3)

- **Branch:** `work/v1-iteration-02-local-hub`
- **Frozen RC114 baseline:** `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa` (`rc114/` byte-identical)
- **Commercial Gate:** **HOLD** · **Production Gate:** **NO_GO** · **`release_authorized`: `false`**
- **Canonical scope:** 67 PRD requirements · 186 formal acceptance cases · 66 independent UAT cases

## Domain Requirement Coverage

| Domain | Requirement IDs | Implementation | Automated Verification | External / Hardware / Policy Gate |
| :--- | :--- | :--- | :--- | :--- |
| Identity, Auth & Device Binding | `AUTH-001..003`, `ORG-004`, `ORG-006` | `identity.mjs`, `auth.mjs`, `lan.mjs` | `AUTOMATED_PASS` (`hub.test.mjs`, `sprint2.test.mjs`) | `REQUIRES_HARDWARE` (physical device pairing), `REQUIRES_UAT` |
| Outlet & Catalog | `ORG-001..003`, `CAT-001..006` | `configuration.mjs`, `catalog-core` | `AUTOMATED_PASS` (`hub.test.mjs`, `core.test.mjs`) | `REQUIRES_UAT` |
| Financial Engine & Governance | `FIN-001..004` | `financial.mjs` (BigInt IDR/BPS, rounding, fail-closed prod gate) | `AUTOMATED_PASS` (`core.test.mjs`, `sprint3.test.mjs`) | `REQUIRES_POLICY_APPROVAL` (accountant-signed tax/service/rounding policy) |
| Orders, Tables & KDS | `ORD-001..008`, `KDS-001..003` | `operations.mjs` (schema v4, idempotency, stations, split/merge, approvals) | `AUTOMATED_PASS` (`core.test.mjs`, `sprint2.test.mjs`) | `REQUIRES_UAT` |
| Payments, Refunds & Shifts | `PAY-001..005`, `SHF-001..004` | `operations.mjs` (split tender, immutable receipts, closed-shift triggers) | `AUTOMATED_PASS` (`core.test.mjs`, `sprint2.test.mjs`) | `REQUIRES_POLICY_APPROVAL` (accounting variance thresholds), `REQUIRES_UAT` |
| Inventory & Reporting | `INV-001..004`, `REP-001..003`, `AUD-001` | `inventory.mjs` (recipes, immutable ledger, 6 reports) | `AUTOMATED_PASS` (`core.test.mjs`, `sprint2.test.mjs`) | `REQUIRES_POLICY_APPROVAL` (stock-out commercial policy), `REQUIRES_UAT` |
| Production Web POS | `WEB-001..004` | `apps/production-web/` (hardened BFF + interactive multi-role UI) | `AUTOMATED_PASS` (`sprint2.test.mjs`, `sprint3.test.mjs`, Playwright 360/768/1280) | `REQUIRES_UAT` |
| Production Android App | `MOB-001..004` | `PARTIAL` (`apps/production-mobile-adapter/index.mjs`; native RN TLS pinning & Expo prod build not yet wired into physical APK) | `AUTOMATED_PASS` (adapter unit/E2E only); native APK `NOT_RUN` | `REQUIRES_HARDWARE` (physical Android device QA + native TLS pinning) |
| LAN Transport & Resilience | `HUB-001`, `LAN-001..003` | `lan.mjs`, `client.mjs`, `server.mjs` (TLS 1.3 + cert pinning + single-use pairing) | `AUTOMATED_PASS` (loopback TLS simulation `sprint2.test.mjs`) | `REQUIRES_HARDWARE` (physical multi-device LAN partition & CA cert UX) |
| Printing & Cash Drawer | `PRN-001..003` | `printing.mjs` (durable queue, dedupe, `UNCERTAIN`, reprint, drawer) | `AUTOMATED_PASS` (simulated adapter `hardwareVerified: false`) | `REQUIRES_HARDWARE` (physical ESC/POS thermal printer & cash drawer) |
| Backup, Restore & Portable Packaging | `BKP-001..003`, `INS-001` | `backup.mjs`, `run.mjs`, `scripts/package-portable-hub.mjs` | `AUTOMATED_PASS` (`sprint2.test.mjs`, `sprint3.test.mjs`) | `PARTIAL` (portable package only; signed Windows MSI installer `NOT_RUN`) |

## Formal Gate Summary
- **Automated backend/BFF/adapter/packaging verification:** Executed & passing on Windows Node v26.14.0 + GitHub Actions Node 22 matrix (`local-hub.yml`).
- **Formal acceptance (186 cases):** `NOT_RUN` (external/independent sign-off required).
- **Independent human UAT (66 cases):** `0/66` (`NOT_RUN`).
- **Physical hardware (Android device, ESC/POS printer, cash drawer, physical LAN):** `NOT_RUN`.
- **Accountant/tax/security/privacy sign-off:** `PENDING`.
