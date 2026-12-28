# Architecture — verified source-of-truth inventory

Repository root wraps the frozen distribution under `rc114/`. Application source lives in `rc114/app/` (Node ES-module npm workspace, `engines.node`: `>=22.13.0 <23`).

## V1 Local Hub configuration foundation (Iterations 2–3)

`apps/production-local-hub` is a separate Node 22 runtime outside the immutable RC114 distribution. The ADR-001 direction is a single Local Hub authority per outlet. Iterations 2–3 implement identity bootstrap, online device credentials, scoped authenticated sessions, audit, dedicated SQLite profile/lock/private storage validation and an additive schema-v2 outlet/catalog/financial-draft configuration slice. It reuses reviewed `auth-core` and `catalog-core` primitives without altering them. Catalog snapshots are immutable, prices quoted from the authoritative active revision in integer IDR, and effective-dated financial profiles remain drafts. Live activation fails closed pending approved owner/accountant policy; operational readiness remains false. TLS/pairing is not implemented and the listener accepts only exact IPv4 loopback. Operational orders, payments, inventory and signing/lease policies remain deferred. Neither legacy lab is exposed through this foundation.

Planning source `planning/v1-production-roadmap` at `012b390391275f7a2c7ee66649c2aa91b91ccc31`; implementation from `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`. See `docs/product/iterations/ITERATION_02_IMPLEMENTATION.md` and `docs/product/runbooks/LOCAL_HUB_IDENTITY_FOUNDATION.md`. No change to RC114 manifest inventories, baseline authorities or existing DB schema. Commercial HOLD / Production NO_GO.

## Two distinct runtime tracks (do not conflate)

### 1. Authoritative Beta 0.1 RC114 Local Runtime (dependency-free Node 22 + `node:sqlite`)
Powers all 1,234 regression tests, 57 extended RC tests, Playwright browser suites, and `/beta`, `/customer`, `/ops/*`, `/owner/*`:
- `apps/unified-lab/`: Single SQLite authority (`control.sqlite`, `unified_profile` v10/v11) serving loopback `127.0.0.1:4310` (`scripts/beta-local.mjs`, `scripts/beta-launch.mjs`) and optional private-IPv4 LAN customer server on port `4311` (`customer-lan.mjs`, `customer-lan-store.mjs`). Includes `reservations.mjs`, `production.mjs`, `delivery.mjs`, `offline.mjs`, `offline-inventory.mjs`, `offline-allocation.mjs`, `offline-shift.mjs`, `offline-lease.mjs`, `recovery.mjs`, `admin.mjs`, `image-studio.mjs`, `opening-finance.mjs`, `charge-config.mjs`, `migration.mjs`, `backup.mjs`, `table-qr.mjs`.
- `apps/integration-lab/`: Core domain engines mounted by `unified-lab` (`shared.mjs`, `waiter.mjs`, `kitchen.mjs`, `print-queue.mjs`, `inventory.mjs`, `finance.mjs`, `bank.mjs`, `business-date.mjs`, `shifts.mjs`, `handover.mjs`, `refunds.mjs`, `split-bill.mjs`, `merge-bill.mjs`, `drawer-transfer.mjs`, `drawer-expenses.mjs`, `transfer-approval.mjs`, `growth.mjs`, `promotion.mjs`, `payment.mjs`, `payment-state.mjs`).
- `apps/saas-lab/`: Synthetic tenant/subscription/quota control plane and operator CLI.
- `apps/owner-lab/`: Active 29-route management web UI (`/owner/*`: dashboard, health, kitchen, catalog, stock, recipes, production, purchases, transfers, counts, finance, banks, sales, refunds, delivery, offline-sales, offline-shifts, offline-exceptions, shifts, handovers, expenses, invoices, approvals, journal, members, vouchers, outlet, branding, users, devices, audit).
- `apps/ops-lab/`: Active operational web UI (`/ops/*`: cashier, waiter, kitchen/KDS, service, shifts, receipts, recovery, reservations, delivery admission).
- `packages/`: Shared JS/TS modules (`auth-core`, `catalog-core`, `sync-core`, `poc-core`, `domain`, `ui`, `vendor/ea88-qr`).
- Database footprint: **148 SQLite `CREATE TABLE` definitions across 43 schema files** (across `apps/` and `packages/`, including `lab_*`, `pos_*`, `offline_*`, `saas_*`, `auth_*`, `sync_*`, `catalog_versions`, `unified_profile`, `beta_product_images`).

### 2. Early Production & Native Framework Scaffolds (not at parity with `unified-lab`)
- `apps/api` (`@tavora/api` v0.85.0): NestJS 11 + Prisma 7.9 + PostgreSQL 16. **DEV 0.09/0.10.5 scope only**: 4 controllers (`HealthController` reporting `0.10.5`, `IdentityController`, `SyncController`, `CatalogController`; 26 mapped routes) and 4 SQL migrations creating **11 PostgreSQL tables** with `ENABLE/FORCE ROW LEVEL SECURITY` (`tenants`, `outlets`, `devices`, `auth_users`, `auth_memberships`, `auth_device_keys`, `auth_sessions`, `auth_audit`, `sync_streams`, `sync_sales`, `catalog_versions`). None of the POS/KDS/shift/inventory/finance/reservation/production/delivery tables exist in PostgreSQL yet.
- `apps/backoffice` (`@tavora/backoffice` v0.85.0): Next.js 16 + React 19.3 early scaffold (`/`, `/admin`, `/system`, `/catalog/[[...section]]` + identity/catalog API proxy routes); `@types/react(-dom)` aligned to `~19.3.0`. Does NOT power `/owner/*` beta UI.
- `apps/mobile` (`@tavora/mobile` v0.90.27): Expo `~58.1.5` + React Native `0.88.2` + `expo-router ~58.1.2` + `react-native-screens ~4.31.0` + `@types/react ~19.3.0` source covering dedicated offline cash lane and online shared unified mode, plus Android QA config plugin and isolated staging (`scripts/native-stage.mjs`). Both `offline` and `shared` Android prebuilds verified; Gradle APK build blocked externally by Maven Central HTTP 429; physical device runtime `NOT_RUN`.
- `apps/hardware-lab` & `apps/local-hub`: ASCII ESC/POS formatters + one-shot TCP loopback worker/simulator; early unauthenticated POC hub.

## Version & manifest matrix
- **Immutable baseline (`rc114-import` / `v0.1-beta-rc114`, `d6cd23f`):** `RC114` `5ced9930...` (3,222 files), `RC108` `336f23a9...` (3,206), `RC102` `4ba54573...` (3,197), `RC96` `48ea2f4e...` (3,190), `EA312` source `f8e9833f...` (2,840). Preserved untouched.
- **Working branch (`work/cp1-cp5-batch`):** Synchronized 5-step manifest DAG (file counts unchanged so `rc102_closeout.py` stays valid):
  - `EA312_FILE_MANIFEST.json`: 2,840 files, SHA-256 `c954c704521a934be88d2001e0d72affe1b109b0765c29cf9c01a75b0ecc953e`
  - `RC96_PACKAGE_MANIFEST.json`: 3,190 files, SHA-256 `758fa6ec2a860d79b85dd6173df5941d15c524439227acb4cfdacd9472d4e2d3`
  - `RC102_PACKAGE_MANIFEST.json`: 3,197 files, SHA-256 `89c41db0a6c30f7a59685299b5a605cd454865442bee332411199c236eedba42`
  - `RC108_PACKAGE_MANIFEST.json`: 3,206 files, SHA-256 `6af2246cf8aa9355eb92917caadb2bb5c7eabf8f51afa3e43f0e62db734cba16`
  - `RC114_PACKAGE_MANIFEST.json`: 3,222 files, SHA-256 `63dc1b08842ed749025e5fadd7bb25b6c57a7de80e4ffee28d6b5c3312572519`
- UI/package labels: `/beta` renders `Beta 0.1 RC96`; `beta-launch.mjs` prints `TAVORA EA300`; root `package.json` is `0.0.9027`; `apps/mobile` `0.90.27`; `apps/api` & `apps/backoffice` `0.85.0`; `HealthController` `0.10.5`; core packages `0.0.6`–`0.0.9`.

## Tooling & immutability
- `rc114/qa/`: RC1–RC114 verification runners, Playwright scripts (23 groups in `rc96-browser-plan.json`), 4 unittest files (56 tests). `rc102_closeout.py` preserves `HIST_SOURCE` (`f8e9833f...`) for historical RC96 archive checks.
- `rc114/release/`: Checkpoint reviews, `closure_status.json`, `pilot_acceptance_66.csv`, `formal_acceptance_186.csv`, `coverage_gap_register.csv`.
- Do NOT run `npm install`, `prisma generate`, `next build`, `diagnose.mjs`, or Python without `-B` inside `rc114/`; always stage in an external directory until an intentional checkpoint updates manifests.
