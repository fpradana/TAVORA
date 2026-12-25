# PostgreSQL & Next.js Migration Blueprint

- **Status:** Design blueprint only — NO destructive migrations executed; authoritative local Beta 0.1 RC114 runtime remains Node 22 + `node:sqlite` (`apps/unified-lab`).
- **Verified baseline:** Branch `work/cp6-cp10-batch` (from `work/cp1-cp5-batch` `f2152d1`; frozen `rc114-import` / `v0.1-beta-rc114` at `d6cd23f`).
- **Release governance:** Commercial `HOLD` · Production `NO_GO` · `release_authorized: false`.

---

## 1. Executive Architecture & Scope Boundary

TAVORA currently operates two distinct tracks that must NOT be conflated:

1. **Authoritative Local Beta Runtime (`apps/unified-lab` + `apps/integration-lab` + `apps/saas-lab` + `apps/owner-lab` + `apps/ops-lab`):** Dependency-free Node 22 + `node:sqlite` (`control.sqlite`, `unified_profile` v10/v11) serving loopback `127.0.0.1:4310` and optional private-IPv4 customer LAN listener `4311`. Verified source footprint: **148 SQLite `CREATE TABLE` definitions across 43 schema files** (`11` foundation + `91` server operational + `46` client-local/POC).
2. **Early Framework Scaffolds:**
   - `apps/api` (`@tavora/api` v0.85.0): NestJS 11 + Prisma 7.x (`~7.10.1` after CP8 patch) + PostgreSQL 16 with **4 SQL migrations creating 11 foundation tables** (`ENABLE` + `FORCE ROW LEVEL SECURITY`), 4 controllers (`HealthController`, `IdentityController`, `SyncController`, `CatalogController`; 26 routes).
   - `apps/backoffice` (`@tavora/backoffice` v0.85.0): Next.js `16.5.3` + React `19.3.0` scaffold with **4 UI routes** (`/`, `/admin`, `/system`, `/catalog/[[...section]]`) and 2 same-origin API proxy handlers (`/api/identity/[...parts]`, `/api/catalog/[...parts]`).
   - Historical draft DDL (`rc114/app/docs/architecture/postgresql.sql`): 73 draft DEV 0.03 tables (`BIGINT` minor units, no RLS, no triggers, not wired to migrations).

**Core design rule:** Migrate server-authoritative domains incrementally via SQL-first forward-only PostgreSQL migrations and NestJS domain modules while preserving exact integer IDR invariants, append-only audit trails, maker-checker controls, and offline-first client protocols (`@tavora/mobile` / `id.tavora.*`).

---

## 2. Verified 148-Table & Domain Mapping (`11 + 91 + 46 = 148`)

### Group A — Existing 11 PostgreSQL Foundation Tables (Already Migrated + RLS)

| Source SQLite File | Tables (11) | PG Migration | Notes / Drift |
|---|---|---|---|
| `packages/auth-core/lab.sql` | `tenants`, `outlets`, `devices`, `auth_users`, `auth_memberships`, `auth_device_keys`, `auth_sessions`, `auth_audit` | `20261207000100_foundation`, `20261207000200_auth` | `prisma/schema.prisma` models only 3 tables (`tenants`, `outlets`, `devices`); remaining 8 managed via raw SQL + `pg` pool. |
| `packages/sync-core/schema.sql` | `sync_streams`, `sync_sales` | `20261207000300_sync` | `REVOKE UPDATE, DELETE, TRUNCATE ON sync_sales` for `tavora_runtime`. |
| `packages/catalog-core/service.js` | `catalog_versions` | `20261207000400_catalog` | `REVOKE UPDATE, DELETE, TRUNCATE ON catalog_versions` for `tavora_runtime`. |

### Group B — 91 Server-Authoritative Operational & Financial Tables to Port to PostgreSQL

| # | Domain | Source File(s) | Count | Tables | Target PG Enhancements |
|---|---|---|---|---|---|
| 1 | SaaS & Control Plane | `apps/saas-lab/service.mjs` (4), `apps/unified-lab/server.mjs` (1) | 5 | `saas_subscription`, `saas_commands`, `saas_billing`, `saas_operator`, `unified_profile` | Keep `saas_operator` outside tenant RLS (dedicated operator role); replace `unified_profile` with `schema_capabilities` version table. |
| 2 | Outlet Admin, Charges, Branding & Media | `apps/unified-lab/admin.mjs` (4), `image-studio.mjs` (1) | 5 | `lab_receipt_defaults`, `lab_menu_preferences`, `lab_outlet_branding`, `lab_admin_commands`, `beta_product_images` | Store media blobs in object storage (S3/GCS-compatible) with DB SHA-256 metadata + content-type allowlist (`image/webp`, `image/svg+xml` sanitized). |
| 3 | Shared Floor, Waiter & Customer LAN | `apps/integration-lab/shared.mjs` (4), `waiter.mjs` (1), `customer-lan-store.mjs` (2) | 7 | `lab_shared_authority`, `lab_shared_orders`, `lab_shared_additions`, `lab_shared_commands`, `lab_waiter_requests`, `lab_lan_sessions`, `lab_lan_order_owners` | Add normalized `order_lines` / `order_line_modifiers` tables referencing `catalog_versions` snapshots; keep `version` optimistic concurrency integer. |
| 4 | Reservations | `apps/unified-lab/reservations.mjs` (3) | 3 | `lab_reservations`, `lab_reservation_commands`, `lab_reservation_events` | Enforce half-open no-overlap interval on assigned tables via PostgreSQL `EXCLUDE USING gist (tenant_id WITH =, outlet_id WITH =, table_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)` where active; exclude PII from audit logs. |
| 5 | Kitchen/KDS & Print Queue | `apps/integration-lab/kitchen.mjs` (4), `print-queue.mjs` (2) | 6 | `lab_kitchen_routes`, `lab_kitchen_tickets`, `lab_kitchen_commands`, `lab_kitchen_history`, `lab_print_jobs`, `lab_print_commands` | Use `SKIP LOCKED` claim lease semantics for print workers; append-only `kitchen_history`. |
| 6 | Shifts, Handover & Crash Recovery Fences | `apps/integration-lab/shifts.mjs` (4), `handover.mjs` (3), `recovery.mjs` (2) | 9 | `lab_shift_enabled`, `lab_shifts`, `lab_shift_sales`, `lab_shift_commands`, `lab_handover_enabled`, `lab_handover_requests`, `lab_handover_final`, `lab_recovery_requests`, `lab_recovery_fences` | Enforce `CHECK (maker_id <> reviewer_id)` on `handover_requests` and `recovery_fences`; immutable triggers on `handover_final` and `recovery_fences`. |
| 7 | Payment Intents, Settlements & Refunds | `apps/integration-lab/payment-state.mjs` (4), `refunds.mjs` (1), `finance.mjs` (1: `lab_shared_settlements`) | 6 | `lab_payment_enabled`, `lab_payment_intents`, `lab_payment_events`, `lab_payment_commands`, `lab_shared_settlements`, `lab_cash_refunds` | Unique `(tenant_id, outlet_id, order_id)` on `shared_settlements`; immutable triggers; explicit `payment_tenders` child table for split/mixed tender math. |
| 8 | General Ledger, AP, Treasury, Bank & Period Close | `apps/integration-lab/finance.mjs` (9 remaining) | 9 | `lab_finance_enabled`, `lab_finance_completion`, `lab_finance_journal`, `lab_finance_commands`, `lab_finance_expenses`, `lab_finance_invoices`, `lab_finance_remittances`, `lab_finance_payment_requests`, `lab_finance_closes` | Split `lab_finance_journal.lines` JSON into normalized `finance_journal_entries` + `finance_journal_lines`; normalize bank accounts, bank transfers, reconciliation observations, drawer transfers, and opening cutovers (currently serialized inside `lab_finance_commands`). |
| 9 | Inventory, Recipes, Procurement, Transfers & Counts | `apps/integration-lab/inventory.mjs` (11) | 11 | `lab_inventory_enabled`, `lab_inventory_strict`, `lab_ingredients`, `lab_recipes`, `lab_stock_movements`, `lab_purchase_orders`, `lab_stock_transfers`, `lab_stock_counts`, `lab_inventory_commands`, `lab_ticket_recipes`, `lab_ticket_consumed` | Exact `BIGINT` quantities in base unit (`g`, `ml`, `each`) and moving-average cost in integer IDR; dual-outlet RLS policy on `stock_transfers`. |
| 10 | Kitchen Production & Overhead Costing | `apps/unified-lab/production.mjs` (3) | 3 | `lab_production_recipes`, `lab_production_batches`, `lab_production_commands` | Normalize `production_overhead_allocations` referencing `finance_expenses` with `SELECT ... FOR UPDATE` remaining-capacity check inside posting tx. |
| 11 | Growth/Loyalty & Promotions/Vouchers | `apps/integration-lab/growth.mjs` (4), `promotion.mjs` (5) | 9 | `lab_growth_enabled`, `lab_members`, `lab_loyalty_sales`, `lab_growth_commands`, `lab_promotion_enabled`, `lab_vouchers`, `lab_voucher_disabled`, `lab_voucher_uses`, `lab_promotion_commands` | Unique voucher redemption constraint + integer points ledger; encrypt/minimize member contact fields per UU PDP review. |
| 12 | Delivery Simulator & Offline Lane Governance | `apps/unified-lab/delivery.mjs` (5), `offline.mjs` (6), `offline-allocation.mjs` (2), `offline-inventory.mjs` (2), `offline-shift.mjs` (3) | 18 | `lab_delivery_channel`, `lab_delivery_mapping`, `lab_delivery_orders`, `lab_delivery_events`, `lab_delivery_commands`, `lab_offline_grants`, `lab_offline_remits`, `lab_offline_seals`, `lab_offline_retirements`, `lab_offline_exceptions`, `lab_offline_exception_reviews`, `lab_offline_allocations`, `lab_offline_allocation_usage`, `lab_offline_recipe_grants`, `lab_offline_costs`, `lab_offline_shift_modes`, `lab_offline_shift_closes`, `lab_offline_shift_handovers` | Keep delivery simulator disabled by default (`enabled = false`); `UNIQUE` collision guard between `sync_sales.order_id` and `shared_orders.id`; immutable triggers on `offline_grants`, `offline_seals`, `offline_retirements`, `offline_exceptions`, `offline_exception_reviews`, `offline_remits`. |

### Group C — 46 Embedded Device/Client-Local SQLite Tables (Remain Local, Not Cloud PG)

These tables stay on the Android/iOS device or local hub SQLite engine and must NOT be moved to cloud PostgreSQL:
- **Mobile (`apps/mobile`, 2):** `pending` (`src/unified.ts`), `waiter_draft` (`src/waiter-draft.ts`).
- **Auth/Catalog client caches (2):** `offline_auth` (`packages/auth-core/offline-lab.js`), `catalog_cache` (`packages/catalog-core/cache.js`).
- **Legacy/local POC offline engines (`packages/poc-core/*`, 42):** `advanced.js` (4), `approval-node.js` (2), `core.js` (10), `financial-journal-node.js` (1), `lifecycle-node.js` (2), `offline-lane.js` (5), `offline-sync.js` (2), `offline-workspace.js` (5), `pos.js` (7), `projection-node.js` (2), `tables.js` (2).

---

## 3. Tenant & Outlet Isolation — Verified RLS Coverage Gaps

Auditing `rc114/app/apps/api/src/auth-db.ts` and `rc114/app/apps/api/prisma/migrations/*/migration.sql` identifies four concrete gaps to close before migrating operational tables:

1. **Missing outlet-level RLS:** Existing `tenant_scope` policies check only `tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid`. Operational tables MUST enforce dual-GUC session context set transaction-locally (`set_config(..., true)`):
   - `app.tenant_id` (required UUID; empty/missing returns 0 rows, malformed raises `22P02`).
   - `app.outlet_id` (required UUID for outlet-scoped actors; `app.actor_role = 'OWN'` may query across outlets within the same `tenant_id` only).
   - Special policy on `stock_transfers`: allow visibility/action when `source_outlet_id = app.outlet_id OR destination_outlet_id = app.outlet_id` within matching `tenant_id`, with column-scoped state transitions.
2. **Tenant-wide advisory lock contention (`apps/api/src/auth-db.ts:5`):** `pg_advisory_xact_lock(hashtextextended($1, 0))` serializes ALL outlets and requests of a tenant on a single lock. Replace with:
   - Row-level `SELECT ... FOR UPDATE` on domain aggregates (`shared_orders`, `shifts`, `ingredients`, `finance_invoices`, `finance_expenses`, `sync_streams`).
   - Narrow `(tenant_id, outlet_id, domain)` advisory transaction locks strictly for period close, opening cutover, reservation overlap setup, and gapless sequence checks.
3. **Prisma `schema.prisma` drift:** Only 3 models exist in `schema.prisma` vs 11 migrated tables. Adopt **SQL-first forward-only migrations** (`prisma migrate deploy` + startup schema assertion checking `relrowsecurity AND relforcerowsecurity AND NOT pg_has_role(current_user, relowner, 'MEMBER')` for every authoritative table). Ban `prisma migrate dev` / `db push` resets in shared/staging/prod environments.
4. **Defence-in-depth immutability:** Today immutability on `auth_audit`, `sync_sales`, and `catalog_versions` relies on `REVOKE UPDATE, DELETE, TRUNCATE` from `tavora_runtime`. Add PostgreSQL `BEFORE UPDATE OR DELETE` triggers raising `IMMUTABLE_*` on all append-only ledgers (`auth_audit`, `sync_sales`, `catalog_versions`, `finance_journal_entries`, `finance_journal_lines`, `shared_settlements`, `finance_closes`, `finance_remittances`, `offline_seals`, `offline_retirements`, `offline_exceptions`, `offline_exception_reviews`, `recovery_fences`) so even administrative scripts cannot silently mutate history.

---

## 4. Financial Invariants in PostgreSQL

- **Exact integer IDR:** All monetary columns use `BIGINT` (`CHECK (amount >= 0 AND amount <= 1000000000000)` — never `REAL`/`DOUBLE PRECISION`/`NUMERIC` floating drift). Basis-point tax/service calculations remain integer floor/exact-remainder algorithms matching `packages/poc-core/core.js` and `apps/integration-lab/split-bill.mjs`.
- **Balanced double-entry constraint trigger:** Replace JSON lines in `lab_finance_journal` with `finance_journal_entries` (header: `tenant_id`, `outlet_id`, `id`, `kind`, `ref`, `actor_id`, `at_ms`, `business_date`, `posting_period`) and `finance_journal_lines` (`account`, `debit`, `credit`, `CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))`). Attach a `DEFERRABLE INITIALLY DEFERRED` constraint trigger asserting `SUM(debit) = SUM(credit) AND SUM(debit) > 0` per entry at transaction `COMMIT`.
- **Read-time `RC44` integrity:** Preserve read-time metadata, period, and balance checks returning HTTP `409` if out-of-band corruption is detected.
- **Maker-checker DB constraints:** Add `CHECK (maker_id <> reviewer_id)` on expenses, AP payment requests, refunds, shift handovers, bank transfer approvals, and recovery fences.
- **Business-date immutability:** Store `at_utc TIMESTAMPTZ` alongside derived `business_date DATE` and `posting_period CHAR(7)` (`YYYY-MM`) computed from locked per-outlet policy (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`; opt-in on empty outlets only).

---

## 5. Data Migration & Zero-Rupiah Reconciliation Protocol

1. **Pre-cutover freeze (read-only SQLite):** Confirm `RUNNING.lock` absent, zero `OPEN` shifts, zero unfinalized handovers, all dedicated offline lanes `SEALED` + `REMITTED`/`HANDED_OVER` + zero unresolved `lab_offline_exceptions`, zero active print claims, and `verifyJournalEntries` + `financialReport` pass with `trialBalanceDifference = 0`.
2. **Deterministic export:** Emit versioned JSONL per table + `EXPORT_MANIFEST.json` recording row counts and SHA-256 checksums per file (excluding secrets/raw operator tokens and active `auth_sessions` — sessions MUST be invalidated on cutover so every user re-authenticates).
3. **Transactional staging load:** Load into an empty tenant in PostgreSQL inside a controlled migration transaction with FK/CHECK constraints active and `tavora_migration` admin role (never `tavora_runtime`).
4. **Automated zero-Rupiah reconciliation gate:** Block cutover unless SQLite source and PostgreSQL target match exactly on:
   - All 19 GL account balances (`CASH`, `BANK`, `INVENTORY`, `TRANSFER_CLEARING`, `GRNI`, `AP`, `CAPITAL`, `OPERATING_EXPENSE`, `COOKING_COST`, `STOCK_LOSS`, `RETURN_VARIANCE`, `CASH_VARIANCE`, `OFFLINE_DRAWER`, `DRAWER`, `SIM_CLEARING`, `SALES`, `BANK_INTEREST`, `TAX_PAYABLE`, `SERVICE_PAYABLE`) and `trialBalanceDifference = 0`.
   - Open AP balance per supplier invoice (`amount - paid`).
   - Ingredient base-unit stock quantity and moving-average carrying value.
   - Closed period high-water mark, member loyalty balances, voucher redemptions, and `auth_audit` + `sync_sales` row counts.

---

## 6. Offline-First Compatibility & Sync Architecture

- Keep `@tavora/mobile` (`id.tavora.*`) command journal (`pending` + `waiter_draft`) and Ed25519 offline cash lane protocol 100% compatible against NestJS API routes:
  - `/api/v1/sync/:t/{register,push,pull}` (already backed by PG RLS `sync_streams` + `sync_sales`).
  - Port `/api/v1/offline/:t/*` (`grant`, `lane`, `lease`, `seal`, `retire`, `exception`, `exceptions`, `review-exception`, `shifts`, `shift-close`, `shift-handover`, `remit`) and `/api/v1/recovery/:t/*` (`status`, `request`, `approve`, `list`) using the exact same JSON wire contracts, Ed25519 signatures, frozen catalog/recipe versions, stock allocations, and signed PIN lease envelopes.
- Production mobile builds require HTTPS (`app.config.js` + `acceptance-android.cjs` fail closed in CP8 against cleartext HTTP, QA packages, and lab flags in `production`).

---

## 7. Next.js Backoffice (`apps/backoffice`) Feature Parity Matrix

Current `apps/backoffice` implements **4 UI routes** (`/`, `/admin`, `/system`, `/catalog/[[...section]]`). `apps/owner-lab` exposes **33 nav entries** (29 unified core routes + 2 growth/promotion routes + 2 simulated-payment lab routes):

| Nav Group | `owner-lab` Routes | Current Next.js Parity | Target Migration Wave |
|---|---|---|---|
| Ringkasan | `/`, `/health` | Partial (`/`, `/system` scaffold) | Wave 4 (Dashboard KPIs, sales trend, operational health) |
| Operasional | `/kitchen`, `/catalog`, `/delivery` | Partial (`/catalog/[[...section]]`) | Wave 2 (`/catalog`), Wave 3 (`/kitchen`), Wave 5 (`/delivery`) |
| Persediaan | `/stock`, `/recipes`, `/purchases`, `/transfers`, `/counts`, `/production` | Missing (0/6) | Wave 3 (Inventory, procurement, dual-outlet transfer, production costing) |
| Keuangan | `/finance`, `/banks`, `/sales`, `/refunds`, `/offline-sales`, `/offline-shifts`, `/offline-exceptions`, `/shifts`, `/handovers`, `/expenses`, `/invoices`, `/approvals`, `/journal` (+ lab-only `/payment-intents`, `/payment-reviews`) | Missing (0/13) | Wave 4 (GL, treasury/bank, shifts/handover, AP, refunds, offline review) |
| Pelanggan | `/members`, `/vouchers` | Missing (0/2) | Wave 5 (Loyalty & promotions) |
| Administrasi | `/outlet`, `/branding`, `/users`, `/devices`, `/audit` | Partial (`/admin` scaffold) | Wave 1 (`/users`, `/devices`, `/audit`, `/outlet`, `/branding`) |

**Backoffice security & UX requirements:**
- Upgrade same-origin BFF Route Handlers (`/api/*`) to keep strict UUID path allowlists, `Origin === nextUrl.origin` CSRF enforcement, `Cache-Control: no-store`, strict CSP (`default-src 'none'; script-src 'self'; ...`), and **HttpOnly; Secure; SameSite=Strict** session cookies replacing `sessionStorage` bearer tokens.
- Keep formula-injection CSV escaping (`csvCell`), compact table density toggle, keyboard navigation (`/` search, arrow keys), ARIA landmarks, and TAVORA's warm editorial Indonesian design language (no generic template/AI slop).

---

## 8. Rollback & Disaster Recovery

- **Before write cutover:** SQLite `control.sqlite` remains primary; PostgreSQL runs shadow read-only verification imports. Rollback = discard shadow schema and continue on SQLite.
- **At cutover window:** Keep a checksum-verified immutable read-only copy of the final frozen SQLite snapshot (`TAVORA_UNIFIED_SNAPSHOT_1`). Any reconciliation mismatch aborts cutover immediately and keeps writes on SQLite.
- **Post-cutover:** Enable PostgreSQL WAL archiving / PITR (`RPO <= 5 min`, `RTO <= 30 min`). Any backup restore MUST run `UPDATE auth_sessions SET revoked = true` and invalidate customer LAN sessions (matching `unified-lab/backup.mjs`). Do not support lossy reverse PG->SQLite downgrade after live PG writes begin; use forward compensating reversal entries or PITR restore.

---

## 9. Phased Migration Sequencing (Waves 0–5)

| Wave | Scope | Prerequisite | Rollback Safety |
|---|---|---|---|
| **Wave 0 — Foundation Hardening** | Dual-GUC outlet RLS helper, narrow advisory/row locking, immutability triggers, SQL-first migration guard, HttpOnly cookie BFF auth. | CP8 complete (this batch). | Zero impact on SQLite pilot. |
| **Wave 1 — Identity, Admin & SaaS** | Port SaaS control plane, outlet admin/branding/charges, Next.js `/admin`, `/outlet`, `/branding`, `/users`, `/devices`, `/audit`. | Wave 0 + RLS negative suite extended. | Feature-flagged; SQLite unaffected. |
| **Wave 2 — Catalog, Floor, Waiter & Reservations** | Normalized catalog/order lines, shared floor, waiter requests, reservations (`EXCLUDE USING gist`), customer LAN API, Next.js `/catalog`. | Wave 1. | Shadow reconciliation. |
| **Wave 3 — Kitchen, Print, Inventory & Production** | KDS tickets, print queue (`SKIP LOCKED`), ingredients/recipes/PO/GRN/transfers/counts, production overhead costing, Next.js inventory views. | Wave 2. | Dual-ledger parity tests. |
| **Wave 4 — Finance, Shifts, Treasury & Offline Governance** | Normalized balanced GL (`DEFERRABLE` trigger), shifts/handover, refunds, bank/AP, recovery fences, offline lane endpoints, Next.js finance/approvals. | Wave 3 + accounting sign-off. | Full zero-Rupiah reconciliation gate. |
| **Wave 5 — Growth, Promotions, Delivery & Cutover** | Loyalty, vouchers, delivery admission (opt-in), load/endurance tests, independent pentest, UU PDP review, production key/TLS attestation, pilot cutover. | Wave 4 + all external release gates. | Frozen SQLite archive + PG PITR. |

---

## 10. Exit Acceptance Criteria

PostgreSQL + Next.js may replace `unified-lab` SQLite as the authoritative runtime ONLY when ALL hold:
1. All 91 server operational tables migrated via forward-only SQL with `ENABLE` + `FORCE ROW LEVEL SECURITY` and verified by automated cross-tenant, cross-outlet, immutability, empty-scope, malformed-UUID, and privilege-escalation negative tests.
2. Zero-Rupiah reconciliation gate passes on synthetic multi-outlet, multi-month, offline-lane, production, refund, and split/merge fixtures (`trialBalanceDifference = 0`).
3. Full CP8 security/financial suite + 23/23 Playwright browser flows pass against the NestJS + PG + Next.js stack (zero skipped/weakened assertions).
4. Dedicated Android QA APKs (`id.tavora.offlineqa`, `id.tavora.sharedqa`) pass physical-device acceptance (`14 offline + 38 shared`) against the API contract.
5. Independent human UAT, penetration test, UU PDP privacy/retention review, real PSP/tax/accounting sign-off, and explicit owner authorization are recorded.
