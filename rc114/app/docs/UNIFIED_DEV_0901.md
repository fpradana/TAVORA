# DEV 0.90.1 — Unified Application Completion (PARTIAL)

## Scope
The existing Node 22 SQLite unified lab now serves the owner workspace on port 4310. It uses the same database, service handlers, identity and operational transaction queue as the SaaS control plane. The old 4308 owner and payment labs and API-only unified server option remain available for regression. This is a synthetic localhost-only lab, not a deployable SaaS platform.

## Quick start (Windows)
1. Extract the source to a new folder. Run `RUN_UNIFIED_LAB.cmd` (Node 22.13+; no npm install required for lab).
2. In another terminal run `RUN_UNIFIED_DEMO_SETUP.cmd`. This provisions a synthetic Restaurant merchant and prints tenant ID, outlet ID and username. Repeat the command to recover the same IDs. The generated password is in `demo-data/unified-lab/DEMO_MERCHANT_LOCAL.json`; keep it local. Do not delete or change the input file just to retry a request.
3. Open `http://127.0.0.1:4310/owner`. Paste tenant/outlet IDs, username, and local password. Initial report is zero by design. The demo setup does NOT seed sales, recipes, stock, or staff. Use the operator CLI for custom merchant creation; see the historical 0.90 guide for input keys.
4. Under Katalog, create categories and suppliers, then items. Create areas before tables. Each creation uses current catalog version and validation; no implicit default records. Inventory and finance forms from prior labs are available under role checks. For another outlet, log out and sign in with its ID. Outlet provisioning and staff/device enrollment still require API/CLI; no complete merchant onboarding UI.
5. `RUN_UNIFIED_QA.cmd` executes 18 targeted HTTP cases; `RUN_QA.cmd` runs full 726-test suite. Browser DOM tests need local Python Playwright/Chromium (`python tests/owner-browser-qa.py`). Browser uses fixtures, not actual browser-to-server transport.

## Security boundaries
Public `/owner/bootstrap` returns only capability flags, never tenant/outlet identities. The user provides the tenant/outlet IDs; authenticated `/identity/:tenant/me` and `/merchant/:tenant/outlets` are checked before rendering/fetching operational data. Owner can view authorized outlets; staff see their assigned outlet. Stored scope mismatch clears local session. Bearer and server-side tenant/outlet/role checks remain authoritative. The UI stores token and scope in sessionStorage (not password); not a production session design. Browser request Origin must match exact loopback Host, and browser-origin/Fetch Metadata requests to operator API are blocked. These header checks supplement, not replace, authentication. Operator remains CLI with local bearer credential. No digital payment enabled. No TLS, MFA, production CSRF/session policy, or exhaustive security audit.

## Backup / restore
Commands (use an existing parent directory and **new** destinations):
```
RUN_UNIFIED_BACKUP.cmd snapshot demo-data/unified-lab D:\TavoraBackup\snapshot-001
RUN_UNIFIED_BACKUP.cmd verify D:\TavoraBackup\snapshot-001
RUN_UNIFIED_BACKUP.cmd restore D:\TavoraBackup\snapshot-001 D:\TavoraBackup\recovered-001
```
SQLite backup API creates a consistent snapshot (including committed WAL changes). Integrity/foreign-key checks and operator credential/database binding are validated. Manifest SHA-256 detects accidental file changes; it is not a cryptographic signature or authenticity guarantee. Unexpected nonempty WAL/journal sidecars rejected on verification. Restore never overwrites an existing folder; all user sessions are revoked in restored copy. Operator secret is preserved and must be secured. Snapshot contains sensitive DB, hashes, historical data and operator token; use protected local storage; no encryption/retention/remote backup implemented. Preserve demo login password separately if needed. Do not include backups or credential files in archives. Shut down original runtime before any manual cutover. To run restored database, stop server, preserve original `demo-data/unified-lab` under a different path, and move recovered directory to `demo-data/unified-lab`. Never run original and restored copies concurrently as independent authorities; no reconciliation of external events or split brain. Backups here cover unified DB + operator credential only, not other lab profiles, mobile SQLite, payment provider or printer state outside DB. Migration between schema versions not implemented.

## Evidence
- 717 previous backend cases + 9 new HTTP/SQLite cases = 726 PASS, 0 FAIL. New tests cover public bootstrap, deep links/CSP, same-origin scoped login, foreign origin/operator rejection, outlet creation, ledger isolation, live WAL snapshot and independent restore with session revocation, overwrite/tamper/sidecar rejection, empty catalog publication and stale/invalid references.
- 69 prior fixture DOM cases + 10 new = 79 PASS, 0 FAIL. Scope, login validation/payload/storage, default loading, deep link, mismatched scope, mobile layout, setup links and category/table forms. Screenshots are fixture render.
- Actual CLI/HTTP smoke: demo setup replay identical, login and authenticated outlet list PASS, deep link HTTP 200, initial revenue 0, balance difference 0.
- Core strict typecheck and 48 TS/TSX syntax/relative imports PASS; registry DNS EAI_AGAIN; Android SDK/ADB, Docker, lockfile and dependencies unavailable. No actual full framework, native, live browser HTTP, PostgreSQL, or product acceptance test claimed. 186/186 acceptance cases remain NOT_RUN; 67 requirement audit baseline unchanged.

## Remaining gates
Unified cashier/waiter/KDS UI, direct POS/local sync and ledger integration, multi-tenant digital provider, feature entitlement beyond admission, full setup/role administration and catalog editor, persistent command recovery across refresh, true browser and native acceptance, migration/rollback and restore disaster recovery, audit/observability, production security. Release NO-GO. Next increment: 0.90.2 integrated operational workspace and acceptance gates, rather than production release.
