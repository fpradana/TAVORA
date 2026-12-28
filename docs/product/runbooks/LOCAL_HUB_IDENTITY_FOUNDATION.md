# Local Hub identity foundation — first-run and security runbook

**Iterations 2–3.** `apps/production-local-hub` is a dependency-free loopback identity, outlet and catalog configuration service independent of the synthetic beta and demo POC. It imports reviewed identity/catalog primitives and schema from the frozen RC114 package. Live operational routes and release authorization remain gated.

## Host and storage prerequisites

- Node 22.x, at least 22.13, with `node:sqlite`. No npm installation is necessary. Use a dedicated OS account on a physically controlled host.
- Prepare a new private parent directory outside all Git worktrees, then choose a new `identity` child directory. Never point the service at an existing beta or operator database. The runtime accepts only its own named SQLite file, sidecars and exclusive lock. It rejects foreign files, redirected paths, hardlinks, unknown database profiles and stale locks.
- Windows: use the Security properties of a **new empty** parent directory to disable inherited permissions and restrict access to the current runtime account, SYSTEM and local Administrators. Confirm the runtime account owns the directory, and new child files inherit these permissions. The runtime independently checks the actual owner and Allow ACEs of the immediate parent, data directory and existing data files, using the system Windows PowerShell/.NET ACL API. It rejects unverified ACLs and non-fixed drives. Do not modify ACLs on existing operator data to force initialization.
- Iteration 2.1 distinguishes `HUB_PRIVATE_ACL_UNVERIFIED_OWNER`, `_INHERITANCE`, `_PRINCIPAL`, `_DRIVE`, `_METADATA` and `_TOOL`. New objects created by the runtime are claimed by the current account because an elevated Windows token can default object ownership to Administrators. Existing objects must already be owned correctly; an owner mismatch is denied, not repaired. Preserve failed/stale objects for review.
- Linux: create a private parent (mode 0700) owned by the runtime account on a local filesystem; the runtime requires owner-only permissions on its immediate parent, directory and files. Known ext/XFS/Btrfs/ZFS/F2FS and overlay filesystem types are accepted; use a durable local disk for any future pilot, not a temporary overlay. Physical Linux/host deployment remains unverified. Other host types, network shares and unknown filesystems are rejected.
- Retain trusted control of all ancestors and the OS account. The service is not a sandbox against a hostile host administrator. Never mount the SQLite database on multiple hosts.

## Initialize and start

The following PowerShell example assumes `$data` is the absolute path to the new `identity` child of the prepared private parent. Run from the repository root with Node 22 in PATH.

```powershell
$issued = node apps/production-local-hub/run.mjs init $data | ConvertFrom-Json
```

Initialization generates a random 256-bit bootstrap token. Only its SHA-256 digest, issue time and 15-minute expiry are persisted. The CLI deliberately returns the token once through a captured output pipe and rejects interactive terminal output. Do not print `$issued`, redirect it to a log, transcript or unprotected file, include it in command-line arguments, or share it over LAN. There are no default owners, devices, passwords, subscriptions, sales, signing keys or operational settings.

Start the service in a second terminal as the same account, using the same absolute `$data` path:

```powershell
node apps/production-local-hub/run.mjs start $data 4320
```

The sole listener is `127.0.0.1:4320`. `GET /api/v1/health` reports identity readiness and `operationalReady:false`; `/api/v1/ready` returns 503 until bootstrap, then 200 for identity readiness only. Neither endpoint discloses IDs. Every non-loopback bind or LAN request is rejected before touching data. Browser Origin, Sec-Fetch-Site, cookies, forwarded headers, mismatched Host, duplicate sensitive headers and uncontrolled request bodies are rejected. The service has no CORS, proxy, LAN TLS, discovery, remote admin or public access. Do not expose loopback through a proxy/tunnel.

### Bootstrap owner

Use a unique password from a password manager (12–128 characters, not all whitespace). Read it securely into a temporary variable and never print the body or token. The following example uses the original operator terminal where `$issued` was captured.

```powershell
$base = 'http://127.0.0.1:4320/api/v1'
$secure = Read-Host 'New owner password' -AsSecureString
$plain = [Net.NetworkCredential]::new('', $secure).Password
$payload = @{
    token = $issued.token
    name = (Read-Host 'Business name')
    outletName = (Read-Host 'Outlet name')
    displayName = (Read-Host 'Owner display name')
    username = (Read-Host 'Owner username')
    password = $plain
    timezone = (Read-Host 'Asia/Jakarta, Asia/Makassar or Asia/Jayapura')
    mode = (Read-Host 'QUICK or FULL')
}
try {
    $scope = Invoke-RestMethod -Method Post -Uri "$base/bootstrap" -ContentType 'application/json' -Body ($payload | ConvertTo-Json -Compress)
} finally {
    Remove-Variable plain, secure, payload, issued -ErrorAction SilentlyContinue
}
```

Username follows the existing auth-core format (3–40 ASCII letters, digits, `_ . -`, normalized case-insensitively). Mode and timezone are identity metadata, not authorization for live sales; stock policy remains explicitly unconfigured. The response contains tenantId, outletId and userId, not a session. Provisioning and token consumption commit atomically. Rejected attempts leave the token unconsumed; replay after success is denied.

If a committed bootstrap response is lost, stop the service gracefully, run `node apps/production-local-hub/run.mjs scope $data` locally, and use the returned scope IDs with the previously chosen owner credentials. This cold, read-only command reveals no secrets. If the token expired or was lost before commit, stop the hub and capture `node apps/production-local-hub/run.mjs rotate-bootstrap $data | ConvertFrom-Json` in memory. Reissue is forbidden after provisioning. Never delete the database to force a new bootstrap.

## Authentication and scoped API

All scoped endpoints use `/api/v1/tenants/{tenantId}/outlets/{outletId}`. The one provisioned scope is checked server-side. Example local owner login without recording password in command history:

```powershell
$api = "$base/tenants/$($scope.tenantId)/outlets/$($scope.outletId)"
$secure = Read-Host 'Owner password' -AsSecureString
$plain = [Net.NetworkCredential]::new('', $secure).Password
try {
    $login = Invoke-RestMethod -Method Post -Uri "$api/login" -ContentType 'application/json' -Body (@{username=(Read-Host 'Owner username');password=$plain} | ConvertTo-Json -Compress)
} finally { Remove-Variable plain, secure -ErrorAction SilentlyContinue }
$headers = @{Authorization="Bearer $($login.token)"}
Invoke-RestMethod -Uri "$api/me" -Headers $headers
```

Do not print the login response or headers. Sessions expire after 8 hours absolute; membership/device revocation is checked live. Five incorrect passwords trigger the existing persisted 15-minute lockout. All loopback requests are limited to 120/minute, and bootstrap/login to 12/minute globally, with a 60-second fixed window and bounded audit. Restart resets in-memory rate limits, retains account lockout and durably revokes all prior sessions. Clock rollback while running fails closed. Idle-lock UI, MFA, offline PIN unlock, refresh tokens and password reset/rotation are not implemented.

Every body is a JSON object with only the listed string fields. Session scope and capabilities are determined by trusted server records, never user-supplied actor or role overrides. All scoped actions require the bearer except login. Admin capability is removed for device-bound sessions. Devices are online-only; a successful device login requires both enrolled ID and secret, and subsequent device-bound requests require the exact `X-Tavora-Device-Id` and `X-Tavora-Device-Secret` headers matching the session and persisted digest. Device credentials must never be sent over LAN or printed.

| Method and path relative to `$api` | Body / permission |
|---|---|
| POST `/login` | `username`, `password`; optional paired `deviceId`, `deviceSecret` |
| GET `/me` | Valid scoped session and proof if device-bound |
| POST `/logout` | `{}`; revokes current session |
| GET `/devices` | `device.manage` |
| POST `/devices/enroll` | `name`, `kind` (`TERMINAL`, `WAITER`, `KDS`); `device.manage` |
| POST `/devices/{deviceId}/revoke` | `{}`; `device.manage`; revokes bound sessions |
| POST `/users` | `username`, `name`, `password`, `role`; `user.write` plus core staff-role restrictions |
| POST `/users/{userId}/revoke-access` | `{}`; `user.write`; protected owner/manager/self restrictions |
| GET `/audit` | `audit.read`; last 100 scoped identity and 100 scoped security events |

Enrollment returns a fresh device credential exactly once, with only its digest persisted. No offline signing key is issued. Use an approved secure credential store; native credential storage and LAN enrollment/pairing are not implemented in this iteration. If an enrollment reply is lost, list devices, revoke the uncertain enrollment and re-enroll. Device/access revocation invalidates sessions without deleting records. Log out with POST `{}` and clear token variables. Owner/staff password rotation and recovery, offline key rotation, hardware-backed device identity and encrypted storage are separate gates; do not create reset credentials or edit the database manually.

## Iteration 3 configuration API

The same scoped prefix `$api`, bearer and device proof rules apply. All mutations use POST JSON, explicit `expectedVersion`, a current authorization check in the mutation transaction and audit before commit. Device-bound sessions cannot administer configuration. JSON payloads remain bounded at 8 KiB; larger menu import/pagination is a later slice. GET historical revisions is management-only.

| Path | Contract |
|---|---|
| GET `/outlet` | Current version, identity metadata, descriptive address/hours, IDR currency, unconfigured stock policy |
| POST `/outlet` | `expectedVersion`, `name`, `code`, `timezone`, `mode`, `address`, `businessHours`; owner/manager, owner required to change timezone/mode |
| GET `/catalog` | Current snapshot, version 0 and empty collections before publication |
| POST `/catalog` | `expectedVersion`, `catalog` with exactly `categories`, `items`, `variants`, `groups`, `options`; owner/manager |
| GET `/catalog/versions/{version}` | Immutable prior snapshot |
| POST `/catalog/quote` | `expectedVersion`, `itemId`, `qty`, optional `variantId`, `optionIds`; authoritative pre-charge IDR subtotal only |
| GET `/financial-config` | Latest draft, version 0 and null draft before configuration |
| POST `/financial-config` | `expectedVersion`, `name`, `taxBps`, `serviceBps`, `inclusive`, `basePolicy`, `roundingPolicy`, `effectiveAt` (UTC integer epoch milliseconds at or after server time) |
| GET `/financial-config/versions/{version}` | Immutable historical draft |
| POST `/financial-config/activate` | Owner, `expectedVersion`; fails closed with `FINANCIAL_APPROVAL_REQUIRED` until independently approved activation workflow exists |

Catalog record fields follow the frozen catalog validator: all records have `id`, `name`, `active`; category adds `parentId` (nullable) and integer `sortOrder`; item adds `sku`, `categoryId`, integer IDR `price`, `groupIds` and explicit draft `taxClass`; variant adds `itemId`, `price`; group adds `min`, `max`, `defaultOptionIds`; option adds `groupId`, `price`. Keep existing identifiers in later snapshots and archive by setting `active:false`. Active references, cycles, duplicate SKUs, default choices and modifier counts are validated. The quote requires explicit selected options; defaults are metadata, not implicitly charged. No client-supplied price, floating-point money, final tax/service total or payment is accepted. Publication takes effect at server time; it never rewrites historical revisions.

Financial drafts record explicitly supplied basis points, proposed calculation/rounding descriptions and effective timestamps. No rates are initialized. No client `approved` flag or invented accountant authorization is accepted. Drafts never provide live tax calculations and the hub always reports `operationalReady:false`. Owner/accountant approval and exact effective-dated charge semantics must be independently established before operational activation. Business hours and tax class are descriptive/draft metadata, not legal or scheduling decisions. Stock/business-date activation policy remains unconfigured.

Schema v2 migration is additive under the exclusive lock after read-only profile/integrity validation. Existing identity, device, session and audit rows are retained; startup session revocation still applies. A migration error rolls back schema and version, and startup fails closed. Do not downgrade, import a foreign DB or modify application data to force migration.

## Audit, shutdown and backup boundary

`auth_audit` contains known-actor bootstrap/identity, login/logout, enrollment and access/device revocation effects. `hub_security_audit` holds bootstrap lifecycle, anonymous login/authorization denials and restart revocation counts; rate-limit denial audit is bounded per window. Both streams have append-only triggers. No raw tokens, passwords, device secrets, denied usernames, request URLs or exception stacks are written. Successful core identity mutations include their audit in the same transaction. Denials are durably recorded before response; storage failure returns sanitized `HUB_UNAVAILABLE`. There is no public log/export or automatic upload endpoint.

Stop from the host terminal using Ctrl+C. The service stops accepting connections, drains outstanding work, closes SQLite and releases only its own lock. A crash can leave `HUB_RUNNING.lock`; it is never auto-deleted. Verify no authority process is running, preserve lock/database/sidecars for diagnosis and obtain operator approval for cold recovery. No automatic failover or second writer. A startup integrity failure prevents service; do not overwrite it with a new empty database.

SQLite uses verified WAL, foreign keys, `synchronous=FULL`, serialized transactions and startup quick/FK checks. Do not copy a live database, delete sidecars, or treat a single stale DB file as backup. Encrypted backup/restore and upgrade/rollback are not implemented or accepted. A future approved backup tool must snapshot consistently to encrypted private storage, verify bytes, restore to a separate directory, preserve identity/audit records and revoke sessions. Stop writes on corruption; retain original files and request recovery review.

## Reproducible verification

From `apps/production-local-hub` with Node 22 in PATH run `npm run check` and `npm test`. No dependency installation required. Static JS type checking uses an existing TypeScript 5.9 compiler and Node types from an isolated tool stage:

```text
node <tool-stage>/node_modules/typescript/bin/tsc --allowJs --checkJs --noEmit --module nodenext --target es2022 --skipLibCheck --types node --typeRoots <tool-stage>/node_modules/@types auth.mjs windows-acl.mjs configuration.mjs store.mjs identity.mjs server.mjs run.mjs
```

**NOT_IMPLEMENTED / NOT_RUN:** staff LAN/TLS/certificate lifecycle, discovery, production web/Android integration, offline signing and reconciliation, encrypted backup/restore/upgrade, physical device/LAN/printer, independent security/privacy/accounting review, formal PRD and UAT. Operational readiness is always false until later authorized implementation and acceptance. Commercial HOLD / Production NO_GO.
