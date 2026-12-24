# Architecture — verified source-of-truth inventory

Repository root wraps the frozen distribution under `rc114/`. Application source lives in `rc114/app/` (Node ES-module npm workspace, `engines.node`: `>=22.13.0 <23`).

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
- `apps/backoffice` (`@tavora/backoffice` v0.85.0): Next.js 16 + React 19.3 early scaffold (`/`, `/admin`, `/system`, `/catalog/[[...section]]` + identity/catalog API proxy routes). Does NOT power `/owner/*` beta UI.
- `apps/mobile` (`@tavora/mobile` v0.90.27): Expo 58 + React Native 0.88 source covering dedicated offline cash lane (signed PIN lease, frozen recipe, allocation, shift, named hold/recall, sync outbox) and online shared unified mode (cashier/waiter/KDS, polling, durable waiter draft, receipt preview, supervisor void), plus Android QA config plugin and isolated staging (`scripts/native-stage.mjs`). Not yet built into an APK/IPA or tested on physical devices.
- `apps/hardware-lab` & `apps/local-hub`: ASCII ESC/POS formatters + one-shot TCP loopback worker/simulator; early unauthenticated POC hub.

## Version & manifest matrix
- Release package: `TAVORA BETA 0.1 RC114` (`RC114_PACKAGE_MANIFEST.json`: 3,222 files, SHA-256 `5ced993030b07a3e4899161b9540fbfdea96307463c7b3629594ba003f29654c`).
- Anchored sub-manifests: `RC108` (3,206 files), `RC102` (3,197 files), `RC96` (3,190 files, SHA-256 `48ea2f4e...`).
- Source manifest: `rc114/app/EA312_FILE_MANIFEST.json` (**2,840 files**, SHA-256 `f8e9833f97cce16b25e18443fa12c4366dd109593a058bdf211949095f85721d`) retains `"release": "EA312"` label for verifier compatibility even though contents include RC36–RC96 changes.
- UI/package labels: `/beta` renders `Beta 0.1 RC96`; `beta-launch.mjs` prints `TAVORA EA300`; root `package.json` is `0.0.9027`; `apps/mobile` `0.90.27`; `apps/api` & `apps/backoffice` `0.85.0`; `HealthController` `0.10.5`; core packages `0.0.6`–`0.0.9`.

## Tooling & immutability
- `rc114/qa/`: RC1–RC114 verification runners, Playwright scripts (23 groups in `rc96-browser-plan.json`), 4 unittest files (56 tests).
- `rc114/release/`: Checkpoint reviews, `closure_status.json`, `pilot_acceptance_66.csv`, `formal_acceptance_186.csv`, `coverage_gap_register.csv`.
- Do NOT run `npm install`, `prisma generate`, `next build`, `diagnose.mjs`, or Python without `-B` inside `rc114/`; always stage in an external directory until an intentional checkpoint updates manifests.
