# ADR-001 — Local-first, Single-authority V1 Architecture

**Status:** ACCEPTED AS V1 DIRECTION; implementation and production readiness NOT YET ACCEPTED  
**Decision owner:** Product owner (delegated to the project lead for this planning decision)  
**Date:** 2026-12-28  
**Planning branch:** `planning/v1-production-roadmap`  
**Baseline implementation inspected:** `work/cp36-cp40-ui-sync` @ `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`

## Context

TAVORA has two materially different tracks:

1. A fuller Node.js + SQLite operational beta under `apps/unified-lab/` and `apps/integration-lab/`, with operational web surfaces and extensive domain workflows.
2. A NestJS + Prisma + PostgreSQL foundation with 11 RLS-protected tables and a limited set of identity/catalog/sync APIs. It does not yet contain production parity for the operational POS, kitchen, shift, inventory and finance domains.

The Android app has dedicated offline cash-lane code, signed lease concepts and a synchronization path. This is a bounded offline workflow, not evidence that arbitrary shared operations can safely run independently on every device.

**Important implementation boundary discovered during source inspection:** the current `scripts/beta-local.mjs` explicitly describes a closed synthetic pilot and binds the staff listener to `127.0.0.1`; `beta-launch.mjs` explicitly prints that staff access is localhost-only. Its optional LAN listener is a separate customer-only surface, not a staff/owner operational API. The architecture documentation also describes the existing `apps/local-hub/` as an early unauthenticated POC. Therefore the current beta launcher must never simply be exposed to the restaurant LAN or internet and must not be relabelled as the production Local Hub.

The product's defining need is reliable restaurant operations during local internet outages. Moving all operational domains to PostgreSQL before establishing production acceptance would add a large porting effort and create risk of two competing implementations.

## Decision

Adopt a **local-first, single-authority architecture** for the initial V1 restaurant deployment.

- One **new, production-hardened Local Hub service** (not the current closed synthetic beta launcher) owns the authoritative operational database for a restaurant deployment.
- SQLite is the initial V1 transactional store, accessed only by the Local Hub process.
- Web clients and online Android clients use authenticated, scoped APIs on the production Local Hub; no client mounts or directly edits the SQLite database file.
- The production staff/owner API listener is a distinct, deliberately designed surface with authenticated enrollment, session lifecycle, authorization, transport protection, rate limiting and audit. It must not be created by exposing the synthetic beta's loopback listener.
- The hub may serve approved local-network clients. LAN discovery/pairing, device identity, transport security, revocation and network partition behavior are mandatory acceptance items, not assumed complete.
- Android maintains a bounded, durable offline command/event journal under an explicitly granted signed lease. It does not become a general-purpose second authority.
- Offline commands are constrained by device, user, outlet, role, catalog revision, expiry, transaction count/value and supported operation type. Commands outside that policy fail closed.
- Reconciliation is deterministic, idempotent and auditable. Rejected or conflicting financial events are never silently overwritten or discarded.
- PostgreSQL/cloud is deferred as a future replication, backup, reporting or SaaS expansion target. It is not a second live writer or competing authority in V1.

## Authority model

### Online
The Local Hub validates identity, tenant/outlet/device scope, current permissions, command revision and business rules, then commits the transaction and associated ledger/outbox/audit effects atomically.

### Offline
An enrolled Android device may execute only the explicitly permitted offline cash-sale workflow using its local catalog snapshot and signed lease. The device records immutable evidence and a stable command/event identity. When connectivity returns, the hub verifies signatures, lease scope, expiry, replay, sequence, catalog and financial limits before accepting or routing the event for review.

A locally recorded offline event is **pending/unreconciled**, not automatically a final shared sale. User interfaces must distinguish locally recorded, submitted, accepted, rejected and needs-review states.

### Multiple terminals
All online shared mutations go through the same hub authority. SQLite concurrency is managed inside the authority process. Never place the SQLite database on a network share and allow multiple independent processes/devices to write it.

### Hardware
Print jobs are durable records with explicit queued/sent/confirmed/uncertain/failed states. Payment success is independent of printer success. A disconnect after send must not be treated as proof that the printer did not print.

## Security and reliability requirements

1. Authenticated device enrollment and revocation; device credentials must be scoped to tenant, outlet and device.
2. Protected LAN transport and explicit trusted-network pairing. Private IP address alone is not authentication.
3. Secrets and signing keys provisioned/rotated through an approved secure mechanism; no operator-token-derived production signing keys.
4. Strict server-side authorization for every command/query; UI hiding is not authorization.
5. Tenant/outlet isolation on all records, indexes, foreign keys and query paths.
6. Durable idempotency keys for financial and operational commands.
7. Atomic commit of sale/payment/ledger/audit/outbox effects where the domain requires it.
8. Append-only financial evidence and compensating events; no direct balance rewrites.
9. Bounded offline lease, signed catalog snapshot, sequence/replay protection, device key binding and conflict quarantine.
10. Tested encrypted backup, restore, corruption recovery, disk-full handling, hub restart, host reboot and software upgrade/rollback.
11. WAL/checkpoint and backup strategy must be documented and tested; do not copy a live SQLite file naïvely.
12. Production observability must redact credentials, tokens, personal data and financial secrets.

## Current implementation gap — critical

The existing synthetic beta is useful as a domain/UX and regression foundation, but it is not the production Local Hub service. Its staff listener is loopback-only by design. Its optional customer LAN listener is isolated to customer menu/order flows. The existing `apps/local-hub/server.mjs` is explicitly a demo POC using hard-coded demo bearer tokens; `run.mjs` opts into `0.0.0.0` with `POC_LAN=1`. It is not accepted as a production security boundary. The production Local Hub must be implemented and tested as a distinct runtime/deployment target, reusing domain services only after verifying their environment/configuration assumptions.

Do not change `beta-local.mjs` to bind staff routes to `0.0.0.0` or a private IP as a shortcut. Do not reuse demo credentials, operator-derived signing keys, synthetic seed flows or customer LAN tokens as staff authentication.

## Why not cloud-first PostgreSQL for V1?

Rejected for initial V1 because it would require porting the much fuller operational domain and acceptance suite before a restaurant can use the product, while weakening the offline-first value proposition. The existing PostgreSQL foundation is not discarded; it is deferred until a real cloud/multi-outlet business requirement justifies it.

## Consequences and trade-offs

**Benefits**
- Reuses the most mature operational domain implementation.
- Reduces duplicate domain logic and porting risk.
- Supports same-outlet operation without relying on public internet availability.
- Provides a clear single writer/authority model for online shared operations.

**Costs and risks**
- Local Hub becomes a critical component and needs managed-host reliability, physical protection, backup and recovery.
- Same-outlet LAN access requires secure pairing, transport security and robust device revocation.
- A single outlet's local authority is not automatically a multi-outlet/cloud SaaS architecture.
- Android offline sales require careful reconciliation and may remain pending until accepted by the hub.
- SQLite write serialization, database size, WAL maintenance and backup/restore must be load-tested against a defined pilot workload.

## Deployment assumptions for initial pilot

- One outlet per Local Hub deployment.
- Managed, physically controlled host on the restaurant's local network.
- Web and Android terminals on a trusted LAN when online.
- Cash-first offline workflow only, within approved lease policy.
- No claim of public internet access, automatic cloud failover, multi-outlet central authority or SaaS billing.
- Tax/service-charge configuration remains outlet-specific and requires owner/accountant approval.

## Rejected alternatives

- **Every device owns a shared SQLite file:** unsafe; SQLite is not a multi-host network database.
- **Each client is an independent authority:** creates concurrent financial truth and reconciliation ambiguity.
- **SQLite and PostgreSQL dual-write:** rejected due to distributed transaction and consistency risks.
- **Immediate full PostgreSQL port:** deferred because the operational domain is not at parity and the port does not itself solve local offline service.
- **Public internet exposure of the existing local runtime:** rejected until a separate hardened deployment and threat-model review is complete.

## Reversal criteria

Revisit this ADR only when a concrete business requirement demands central multi-outlet authority, cross-outlet live inventory, cloud failover, centralized subscription/tenant operations, or remote access that cannot be safely supported by the local-first design. A reversal requires a new ADR, migration strategy, consistency model, rollback plan and acceptance evidence. Do not introduce a second authority incrementally.

## Acceptance gate

This ADR records a product/architecture direction, not production readiness. The Local Hub design is accepted for pilot only after:
- a separate production Local Hub runtime exists; its staff/owner API is distinct from the closed synthetic beta and secure device enrollment is verified;
- LAN multi-device concurrency and partition recovery pass;
- Android offline lease/replay/reconciliation cases pass on physical devices;
- backup/restore and upgrade/rollback pass;
- financial invariants and formal acceptance cases pass;
- independent security and accounting reviews are completed;
- owner approves the pilot deployment and release scope.

Until then: Commercial HOLD; Production NO_GO.
