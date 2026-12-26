# CP39 synchronization foundation — source audit and implementation plan

Baseline f220ef1d143925f506f742ba3c07067907a361bc. Core CI run 51966373889: four jobs passed, Android and full browser matrix skipped. Synthetic only.

## Source inventory
- apps/mobile/src/unified.ts: online shared mode restricted to loopback ADB reverse 4310; scoped SQLite pending command journal, durable waiter drafts, explicit recovery, session recheck and bounded transport.
- apps/mobile/src/offline.ts: distinct cash lane, scoped stream, SecureStore signer, signed lease and offline access.
- apps/api/src/sync-controller.ts and packages/sync-core: authenticated register/push/pull, offline sale event protocol; not a shared order replication API.
- apps/unified-lab and apps/integration-lab: existing local authoritative shared operational domain. See ARCHITECTURE.md, SHARED_AUTHORITY_DEV_0201.md and EA260_OFFLINE_SYNC_INTEGRITY.md; historical docs are not current acceptance evidence.
- Standalone sim engine: synthetic single-device role rehearsal, not server authority.

## CP39 proposed bounded scope
Reuse existing shared command journal and authority. Audit unified-core, waiter draft and recovery contracts and their tests before editing. Strengthen scoped pending-command recovery and stale session/authority rejection only where demonstrated gaps exist. Do not introduce a second order engine, automatic failover, standalone upload, or last-write-wins financial merges. Preserve existing loopback restriction and offline cash protocol. No production PostgreSQL domain migration in this checkpoint.

## Acceptance
Exercise two authenticated synthetic terminals against one existing shared authority, competing table/order mutations, identical command replay after lost response, stale epoch/version rejection, session change during request, tenant/outlet isolation, restart recovery and disconnect/reconnect. Verify no duplicate order/payment or silent pending-command loss. Reuse existing tests where sufficient; add focused tests for demonstrated gaps. Distinguish actual HTTP/SQLite tests from native and physical LAN tests. Physical device, LAN partition, printer and independent UAT remain NOT_RUN until evidence exists.

## Delivery
Keep CP35.1 security and money invariants. Preserve main and frozen RC114. Regenerate manifest DAG in dependency order if packaged files change; verify canonical bytes and package handoff. Trigger core and Android CI at final CP40; no local APK build or agent CI polling. CP37 visual parity and CP38 native responsive acceptance remain partial. Commercial HOLD / Production NO_GO.
