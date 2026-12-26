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

## CP39–CP40 execution evidence — 2026-12-26

Base `079af86ee8a08e5e266572f961fb5623f802619a`. Fresh local Windows Node v26.14.0, isolated detached worktree, synthetic loopback HTTP and SQLite. CP38.1 core CI run 51966373889 (4/4 PASS) is prior evidence.

| Acceptance criterion | Fresh local evidence (PASS) |
|---|---|
| Two authenticated terminals, one authority | shared-authority: two cashiers race for free table; native-unified: waiter, cashier, kitchen share authority |
| Competing table/order mutations | shared-authority: same request/table contention and cancel/accept race; native-unified: settle/fence race |
| Lost committed response and exact replay | native-unified: actual settlement commit and receipt count one; waiter-draft: actual HTTP loss/replay count one |
| Stale epoch/version | shared-authority: paused/resumed epoch, stale order version and catalog; waiter-draft: stale revision |
| Session changes during request | native-unified: new regression switches session after actual successful HTTP response, retains command and exact replay creates one request; existing pre-send test also passes |
| Tenant/outlet/device isolation | shared-authority, unified-workspace: foreign tenant/outlet rejection; native-unified/waiter-draft: scoped journal and recovery identity; revoked device replay denied |
| Pending command and restart | native-unified: SQLite journal reopen; waiter-draft: atomic handoff/reopen; shared-authority/unified: authority persistence |
| Disconnect/reconnect and money | shared-authority: stopped authority has no fallback; native-unified: committed cash replay has one receipt and balanced ledger; EA260: ACK rollback/reconnect; financial-hardening: signed journal integrity |
| Recovery fencing | native-unified: unknown/review retained, immutable manager fence, committed replay required, concurrent settlement/fence exclusively commits or fences |
| Invalid responses | native-unified: malformed 200 and forged recovery response preserve pending; EA218: timeout, cancellation and authorization denial |

- First run: eight requested suites **90/90 PASS**, exit 0. Second run: native-unified, ea260-offline-sync, financial-hardening, native-offline-adapter **92/92 PASS**, exit 0 (18 repeated tests, 164 distinct total). One focused regression added to native-unified.test.mjs; no production/runtime defects demonstrated or runtime edits made.
- Mobile strict `tsc --noEmit -p apps/mobile/tsconfig.json` **PASS**, exit 0, existing isolated dependency stage refreshed with current mobile sources. Node 26 differs from the declared Node 22 engine; formal host acceptance remains open.
- EA312/RC96/RC102/RC108/RC114 **MATCH** (2,868/3,218/3,225/3,234/3,250), canonical staged Git bytes matched all nine packaged changes. Anchors updated before containing manifests. RC114 package handoff **PACKAGE_CHECK_ONLY**, runner PASS/exit 0, DIAGNOSTIC_ONLY, no blocked prerequisites, summary SHA-256 `6a0dbf7db7082adf2d7eae4d07b422dbf68bb81d6668ac377a9087e1005844ef`.
- Existing journal, scoped recovery, signed offline cash protocol, standalone isolation and CP35.1 protections preserved. Shared authority remains synthetic/loopback-only. No new engine, failover, financial merge, PostgreSQL domain migration or real data.
- CP37 premium visual parity and CP38 physical responsive acceptance remain partial. APK/CI for CP40, emulator/physical Android, real multi-device LAN partition, printer, Windows host acceptance, accounting/security acceptance, independent UAT and formal PRD remain unverified. Core/Android CI requested on push; no CI polling. Commercial HOLD / Production NO_GO.
