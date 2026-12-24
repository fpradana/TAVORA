# DEV 0.85 — Commercial SaaS control-plane lab (PARTIAL)

## Scope and safety
This is a separate synthetic SQLite identity/control-plane service. It does **not** provision an operational Payment/Owner Lab, a PostgreSQL tenant, a cloud account, a subscription payment, or a production merchant. All previous business labs remain unchanged in scope. No real merchant data or payment credentials. `AuthService` gains an optional provisioning policy hook (unused by legacy profiles). Initial tenant/outlet/owner, audit, subscription, and command record are written atomically in the same SQLite transaction. New outlet/user/device allocations check active subscription and quotas in their existing authorized transaction. Normal login, reads and logout are not gated by subscription; no automatic deletion or identity suspension. This prevents a subscription expiration from being mistaken for a business-data deletion, but operational POS access during expiration is **not tested** because the control plane is separate.

## Start / demo (Node 22.13+; tested Linux Node 22.16.0)
1. Extract into a new directory. Windows: `RUN_SAAS_LAB.cmd` (or `node apps/saas-lab/run.mjs`). Bind 127.0.0.1:4309 only.
2. Second terminal: `RUN_SAAS_DEMO.cmd` (or `node scripts/saas-demo.mjs`). On a fresh profile creates two synthetic tenants and renews A once. Repeating without intervening changes gives identical summary; commands replay. Credentials generated locally in `demo-data/saas-lab/OPERATOR_LOCAL.json` and `DEMO_INPUT_LOCAL.json`; never share, upload, print, or commit. Keep these files with database; incomplete bootstrap or mismatched operator fails closed. No npm install required.
3. Operator CLI: `RUN_SAAS_OPERATOR.cmd plans`, `RUN_SAAS_OPERATOR.cmd merchants`, `RUN_SAAS_OPERATOR.cmd billing`. Mutations: `RUN_SAAS_OPERATOR.cmd provision INPUT.json`, `renew INPUT.json`, `suspend INPUT.json`, `resume INPUT.json`. Input is a locally stored JSON file; no secrets in CLI arguments except the file path. Restrict file access and use only synthetic passwords. Output contains IDs and metadata, not tokens or passwords. No browser operator workspace at this milestone.
4. `RUN_QA.cmd` or `node --test tests/saas.test.mjs`.

## Provisional plans v1 — not commercial pricing
| Plan | Active outlets | Active users (incl owner) | Active devices | Advertised features |
|---|---:|---:|---:|---|
| STARTER | 1 | 3 | 2 | POS |
| RESTAURANT | 3 | 20 | 12 | POS, TABLE, KITCHEN, INVENTORY, FINANCE, GROWTH |
| MULTI | 10 | 100 | 60 | RESTAURANT features + MULTI_OUTLET |

14-day trial, 30-day simulated renewal (fixed durations, not calendar months), no pricing, taxes, invoices, automatic renewal, provider integration, or money movement. Plan changes apply on simulated renewal; downgrade rejected if current active resource count exceeds new plan. No plan catalog editing/version migration. Entitlement metadata returned to owners, **not an operational feature gate**. Resource creation only is enforced. No resource deactivation/re-enrollment/recovery API in this control plane yet. Merchant resource creation has existing AuthService uniqueness and quota protection, not full command idempotency (device key only returned on initial enrollment; lost response requires future recovery flow).

## State & access
- TRIAL or PAID_SIMULATED until `now >= endsAt`, then EXPIRED. SUSPENDED overrides time state; resume does not extend validity. Renewal of expired account starts from now, otherwise extends existing end. Suspended account cannot renew until resumed. Both expired and suspended block new allocations; existing identities and sessions follow standard AuthService rules. No deletion, no payment gateway.
- One generated local operator bearer credential separate from merchant tokens; no named operator accounts, rotation, MFA, RBAC or production security claims. Every operator command has UUID idempotency, expected version for state updates, and unique SIM billing reference. Fingerprint is HMAC over exact field values (including password for replay comparison), never plaintext stored in command journal. Operator key is local and also used for the fingerprint, so no rotation support yet. Provisioning response contains only IDs. Journal rows protected from update/delete by triggers (not tamper-proof against database administrator).
- Merchant owner (without device) sees own subscription only. Existing AuthService restrictions apply to user/outlet/device creation. No operator access to sales, payments, inventory, finance, or other business-data endpoints. Loopback only; any Origin rejected, host allowlist, body cap, no static files or credential endpoints. No TLS/public deployment.

## HTTP contracts
Prefix `/api/v1`; JSON body, bearer token where applicable. Operator paths `/operator/plans`, `/operator/merchants`, `/operator/billing` GET; `/operator/provision`, `/operator/renew`, `/operator/suspend`, `/operator/resume` POST.

Provision body example (replace command ID and synthetic password locally):
```json
{"commandId":"6c10dd39-02bb-4e55-9b11-7a1f9cbaad01","plan":"STARTER","name":"Synthetic Merchant","outletName":"Main","username":"owner","displayName":"Synthetic Owner","password":"replace-with-generated-synthetic-password"}
```
Renew: `commandId`, `tenantId`, `expectedVersion`, `plan`, `reference` (unique `SIM-...` reference). Suspend/resume: same common fields without plan/reference. Retries must use exactly identical command and payload. Results of original command can be historical, read latest state separately. Operator list and billing history capped at 200 with truncation indicator.

Merchant `/merchant/:tenantId/login` POST (`outletId`, `username`, `password`, optional registered device fields per auth contract), `/me` GET, `/logout` POST, `/subscription` GET, `/outlets` GET/POST, `/users/:outletId` POST, `/devices/:outletId` POST. No access to operational POS lab through this service. For resource creation use existing AuthService payloads: outlet `{code,name,mode}`, user `{name,username,password,role}`, device `{name,kind}`. New tenant's initial outlet and owner count toward quota.

## QA evidence
16 new actual HTTP/SQLite tests; full Node regression 708/708; prior Chromium fixture DOM 69/69 (no new SaaS DOM). Demo replay byte-identical output, 2 merchants, 1 simulated billing reference, cross-tenant access 401. See SAAS_QA.log, QA.log, SAAS_DEMO.log, STATIC_085.log and QA_RESULTS.json. Diagnostics: npm registry EAI_AGAIN, ADB/SDK absent; production framework, PostgreSQL/RLS, native, live browser HTTP, physical hardware, PSP and all 186 product acceptance cases remain NOT_RUN. No production readiness claim.

## Next
DEV 0.90: integrate and audit rather than add disconnected modules. Map requirements to actual runnable acceptance, unify merchant provisioning and operational tenant context, enforce entitlements per transaction safely without interrupting settlement/recovery, build named operator identities and UI, verify data migration, native/Next/Postgres, security, backups, offline authority, real payment/hardware, and end-to-end workflows. Prioritize missing real runtime evidence.
