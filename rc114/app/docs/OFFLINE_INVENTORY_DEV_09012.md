# DEV 0.90.12 — Offline Financial & Inventory Reconciliation (PARTIAL)

## Scope and invariants
Synthetic unified SQLite profile v8. Fresh directory required; v7 is refused, not migrated. The existing revenue-only offline lane remains available for backward-compatible lab tests. New opt-in `FROZEN_RECIPE` mode pins the exact recipe version and components for each currently defined selection associated with the authorized catalog version, in the same transaction as grant creation. A grant cannot change mode or be silently refreshed. This is an implementation choice, not a production accounting policy.

The device's authenticated `GET /api/v1/offline/:tenant/lane` returns the allowed selection list for strict mode. Install the returned grant on an empty basic Node SQLite LOCAL engine using `installOfflineLane`. Its SQLite trigger rejects orders using a missing item/variant/modifier selection before payment. Local policy is not hardware-attested and is not implemented in Expo SQLite/React Native. Stock is **not reserved offline**; an isolated terminal may take payment before server learns about shared stock consumption.

Owner or manager without a device may issue a strict grant using `POST /api/v1/offline/:tenant/grant` with JSON body `{deviceId,userId,catalogVersion,maxSales,maxAmount,inventoryMode:"FROZEN_RECIPE"}` and normal scoped bearer token. Existing grant prerequisites (active subscription, fresh dedicated terminal, active CASH account, current catalog, finite limits) apply. Existing modes omit `inventoryMode`. This is API-only; no grant creation UI. Do not put real credentials or production data in the lab.

At ingestion, SyncService first validates signature, sequence, catalog price/tax and replay. For a strict grant, exact frozen selection and recipe quantities are calculated by server. Ingredients are aggregated, then consumed through the existing stock movement engine at carrying value (moving weighted average at **ingestion**, not sale time). A namespace `offline:<eventId>` distinguishes movements from kitchen tickets. Revenue, COGS, stock, immutable per-sale cost detail, sync acknowledgement and audit share one database transaction. Failure rolls back the complete batch; paid local evidence remains pending. Same-event replay cannot double-consume. Stock never becomes negative. A legitimate receipt of real stock can permit exact retry; do not fabricate stock counts/receipts to clear conflicts.

## Evidence from HTTP/SQLite tests
- Grant frozen at issuance, recipe v1 retained after v2 change: 2 rice units, 200 g, Rp4,000 COGS. Revenue Rp70,000, cash Rp80,850, initial inventory Rp130,000 becomes Rp126,000, balance-sheet difference Rp0. Duplicate acknowledgement has no further movement.
- Multiple lines and modifier aggregate exact recipe: 300 g rice, 2 eggs, 250 ml water; Rp10,750 COGS.
- Later stock shortage rolls back whole batch, paid evidence preserved; verified water receipt allows exact retry. Failed revenue journal rolls back stock and cost snapshots.
- Stale/missing recipe denied; immutable mode cannot downgrade. Legacy revenue-only sale has null cost, not a fabricated zero.
- Two concurrent terminals consuming 1,500 g each from 2,200 g: one accepted, one rejected, 700 g remains; Rp30,000 COGS on winner, balanced ledger.
- Authenticated strict selection allowlist prevents missing recipe in basic Node engine; conflicting local grant denied.

## UI and QA
`/owner/offline-sales` shows recorded cost or “Belum direkonsiliasi”. Detail shows per-ingredient quantity (base units) and cost. Finance and dashboard still label recorded result as partial. Owner Chromium fixture has one new test; screenshot files 38/39 are fixture renders, not native UI. Operational harness uses real HTTP bridge but simulated browser routing/storage.

Windows: extract to new folder, `RUN_OFFLINE_INVENTORY_QA.cmd` (offline suite), `RUN_QA.cmd` (full suite). `RUN_UNIFIED_LAB.cmd` + `RUN_OPS_DEMO_SETUP.cmd` create empty demo merchant; QA uses temporary independent DBs. No npm install required for these labs. See `OFFLINE_INVENTORY_QA.log`, `QA.log`, `OWNER_BROWSER_QA_09012.log`, `OPS_BROWSER_QA_09012.log`, `STATIC_09012.log`, and `ENV_DIAGNOSTICS_09012.log` for actual checks.

## Remaining gates
No local stock escrow/reservation, physical consumption or wastage proof, event-time inventory valuation, posting-period backdating, forced permanent conflict correction, offline shift/float reconciliation, native secure storage, actual native sync, expiry or rotation, schema migration, production PostgreSQL/RLS, or Android/iOS acceptance. All 186 product acceptance scenarios remain NOT_RUN. Sale based on recipe is an assumed consumption model; stock movements are not proof of actual ingredient use. Legacy grants are revenue-only; aggregate result is incomplete. Production NO-GO.
