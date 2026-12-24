# TAVORA DEV 0.10.2 — Financial Integration & Hardening
Synthetic development lab only. Do not deploy to public networks or use real merchant data. This version extends DEV 0.07 with authenticated signed cash-sale sync desktop lab and NestJS integration source; no native upload or production certification.

## Windows startup
1. Extract to a new folder. Node 22.x >=22.13, npm, Docker Desktop for PostgreSQL, Android SDK for native Android.
2. Run `RUN_QA.cmd` (no external npm packages needed). Expected 310 tests, 0 failures. Read `docs/QA_STATUS.md` and `docs/QA.log`.
3. Run `SETUP.cmd` (internet needed); this installs frameworks, generates Prisma, and type-checks. If existing `.env` from 0.06, add AUTH_DATABASE_URL and TAVORA_SETUP_TOKEN from `apps/api/.env.example`. Use an isolated development DB.
4. Run `RUN_DB.cmd` to start PostgreSQL, apply migration, grant limited runtime role. Then `RUN_RLS_QA.cmd` for rollback-only RLS smoke test. The migration account and restricted runtime account are different. Never use a superuser for AUTH_DATABASE_URL.
5. Set a random secret >=32 characters in `apps/api/.env` as TAVORA_SETUP_TOKEN, then `RUN_API.cmd`. Generate locally, e.g. `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Do not commit the secret. `/api/v1/health/ready` must return ready.
6. `PROVISION.cmd` prompts for setup token, synthetic company and initial owner details, then returns tenantId/outletId/userId. Keep those identifiers. Disable the provisioning token in `.env` and restart API once done. No default user/password supplied.
7. `RUN_BACKOFFICE.cmd`; open http://127.0.0.1:4302/admin. Enter tenant/outlet UUID, owner username and password. Create cashier and register terminal; copy device ID and one-time device secret to the lab device. Never paste credentials into public chat.
8. Copy `apps/mobile/.env.example` to `.env` for Android emulator local API, or configure a trusted HTTPS development endpoint for physical devices. HTTP is accepted only in dev mode for localhost/emulator addresses, and native cleartext policy can still block it. No blanket cleartext or public server binding. `RUN_ANDROID.cmd` or `RUN_MOBILE.cmd`; enter the company/outlet/device IDs, device key, username and password. iOS requires authorized native build and physical testing.
9. Previous simulator stays desktop QA only (`RUN_HUB.cmd`); mobile sync page shows pending count but does not transmit identity-bound sales until native signing is safe. Do not point it at old demo stream. Old 0.06 mobile DB is retained but not imported. New POC DB is per tenant/outlet/user/device. Switching staff does not delete prior outbox; production shared-terminal model must be migrated explicitly.

## Implemented source
- Core AuthService with scrypt salted hashes, hashed random session and device tokens, 8h session TTL, persistent 5-attempt/15-minute known-user lockout, role and outlet scoping, audit, enrollment/revocation, role change/removal, restricted admin provisioning.
- Nest identity endpoints, restricted pg runtime adapter using transaction-local tenant setting and advisory lock. SQL migration adds 5 identity tables and enables/forces RLS on 8 tables. The Prisma schema still models 0.06 foundation tables; auth migration is SQL-first and auth queries use pg. Do not run Prisma migrate dev/schema push until schema parity is reviewed. Migration deploy and integration remain unverified.
- Native online login source with field errors, route guards, capability-specific navigation, memory-only session, revalidation on interval/app foreground, scoped POC SQLite. Already authenticated live session may continue during outage until expiry; no offline PIN native or durable session restore yet.
- Web admin source for login, company/outlets, employees/role, device enrollment/revocation, audit. Default lists auto-fetch. Memory-only bearer, fixed same-origin proxy, no public provisioning proxy. Refresh requires login. Some server validation is form-level; comprehensive field error and UI regression pending.
- Desktop signed Ed25519 offline-grant/PIN lab, maximum 72h, device/user/outlet/tenant binding, salted verifier, persistent attempt limit, expiry and observed-clock rollback check. Not connected to native or production issuer. A copied/rolled-back DB or compromised host can bypass local trust; native secure storage and attestation are future work. No production grants issued.

## Evidence and blockers
DEV 0.10.1 baseline: 272/272 desktop tests. DEV 0.10.2 adds 38 financial hardening tests (310 total); see current QA log. No framework build, PostgreSQL execution/RLS enforcement, actual native route tests, native PIN, physical device or printer validation. See `docs/QA_STATUS.md`, `docs/AUTH_SECURITY.md`, `docs/AUTH_API.md`, `KNOWN_ISSUES.md`. No PRD acceptance test is promoted to PASS on this evidence. All prior gates remain open.

## DEV 0.08 changes
See `docs/SYNC_PROTOCOL_DEV_008.md`, `docs/QA_STATUS.md` and `docs/QA_RESULTS.json`. New `packages/sync-core` implements signed bounded push/pull, persistent retry scheduling metadata, conflict stop and mirror. `node --test tests/sync.test.mjs` runs the 23 sync tests alone. PostgreSQL migration adds 2 tables and RLS policies. API source adds `/api/v1/sync/:tenantId/{register,push,pull}`. Native upload is deliberately disabled. No production key provisioning or authenticated Hub.

## DEV 0.09 — catalog workflow
1. After migrations, login at http://127.0.0.1:4302/catalog/items as owner/manager with the provisioned tenant/outlet IDs. This workspace has a separate memory-only login; browser reload preserves URL but requires login and loses unpublished draft.
2. Select the outlet. Add categories, then items. Add modifier groups/options and link groups to items in the same unpublished draft (required groups must have enough active options). Save each row into draft. Publish explicitly; server validates all references and increments catalog version atomically. On version conflict, keep draft visible, then reload/re-enter edits deliberately.
3. For import, use `/catalog/import` and existing category IDs; upload CSV or paste content. Exact header `id,sku,name,categoryId,price,active`. Max 500 rows / 200000 characters; existing ID upsert, existing modifier links preserved. No XLSX import/export yet.
4. Configure tax/service in `/catalog/tax`, basis points 100 = 1%. Only single exclusive tax calculated after service. Default 0; this is not legal advice or automatic PBJT mapping.
5. Sign in to mobile with a registered terminal, open POS; it fetches catalog when focused, saves an outlet/user/device-scoped SQLite cache and displays stale cache if connection fails. No hardcoded demo menu for new sales. A first-time unprovisioned cache has no items; no offline login yet. Choose item, variant and options, add to cart, save and pay. Draft version is frozen when selecting the first item. Existing order snapshots stay unchanged.
6. Mobile signed upload remains disabled; catalog-tagged desktop signed event checks are implemented in sync receiver. Legacy untagged lab events accepted only for regression, so strict catalog-required ingestion and historical authority remain open.

See `docs/CATALOG_DEV_009.md`, `docs/QA_STATUS.md`, `docs/QA_RESULTS.json`. Desktop lab data only; no physical device, framework build, PostgreSQL, or UI validation implied.

## DEV 0.10 local POS
After publishing a catalog and logging in, open `/pos/shift`, enter opening cash, select items and modifiers, change quantities, save/hold, recall, and pay cash. `/pos/history` shows recent managed orders and separate read-only legacy rows. Close shift after clearing all drafts and open/held orders. See `docs/POS_DEV_010.md` for rules, limitations and device verification. Never use real data. Next recommended DEV 0.10.1 completes core gaps before table/waiter.

## DEV 0.10.1 — advanced local POS
Read `docs/POS_DEV_0101.md` before using. Additive local schema; back up and do not downgrade. Quantity edit, item split/merge, cash installments, ledger and local-only event journal. Discount/manual external/refund are domain lab only (default approval denies); native UI exposes no approval bypass. `node --test tests/advanced.test.mjs` runs 50 tests. Native advanced transactions are not uploaded; no real data.

## DEV 0.10.2 — financial hardening
Run `RUN_QA.cmd` or `npm test` for 310 desktop tests; `node --test tests/financial-hardening.test.mjs` for the 38 new checks. Read `docs/FINANCIAL_DEV_0102.md` first. Signed desktop approval and journal quarantine are not native or production services; no real payments. Native source adds local shift report list/detail under `/pos/financial-report`. Advanced sync remains disabled. Allocation helper is not yet integrated with split or refund. All previous release gates apply.

## DEV 0.10.3 — financial projection & allocation
Run `RUN_QA.cmd` or `npm test` for 343 tests; `node --test tests/projection.test.mjs` for 33 new tests. See `docs/FINANCIAL_DEV_0103.md`. Semantic replay requires independently initialized receiver baseline; status PROJECTED_LAB is not cloud ACK. Nominal component/refund allocations are previews only. Existing app and cloud integration unchanged; no production use.
