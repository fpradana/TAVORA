# DEV 0.40.1 — Inventory Completion (PARTIAL)
Synthetic loopback SQLite prototype, not an accounting system or production API. Separate strict profile: port 4305, `demo-data/inventory-completion-lab`. Existing DEV 0.40 profile and demo retain compatibility; no data migration or downgrade is supported. Do not delete prior databases or share LOCAL_CREDENTIALS.json. Seed creates two outlets, owner, buyer, inventory staff and earlier cashier/waiter/kitchen credentials. All credentials random and written locally, never packaged. Owner uses a distinct session per outlet. Second outlet only has inventory enabled (not seeded catalog/restaurant workflow). The HTTP lab does not expose full outlet administration; new outlet provisioning beyond seed is via the existing admin service, not this lab HTTP API.

## Run and verification
Windows: `RUN_INVENTORY_COMPLETION_LAB.cmd`, then `RUN_INVENTORY_COMPLETION_DEMO.cmd` in another terminal. Linux: `node apps/integration-lab/run-inventory-completion.mjs` then `node scripts/inventory-completion-demo.mjs`. Requires Node 22.13+ (Node 22.x), no external dependencies for this workflow. Fresh synthetic profile, fixed replay-safe keys; demo is not intended for modified data. Actual demo executed twice with identical output: PO Rp60,000 for 3,000g rice; 500g / Rp10,000 transferred; 100g / Rp2,000 count loss; 2,400g / Rp48,000 source, 500g / Rp10,000 destination. See demo logs. `RUN_QA.cmd` / `npm test`: 560/560; targeted `node --test tests/inventory-completion.test.mjs`: 26/26. All 186 product acceptance cases NOT_RUN.

## Strict profile and permissions
All new endpoints gated on the explicit completion lab profile and session-derived tenant/outlet. Non-device owner/manager can approve/cancel PO, return to supplier, approve/reject counts, dispatch/receive transfer and manage ingredients. BUY creates PO and reads; INV receives goods, submits physical counts and dispatches/receives transfers in its own outlet. FIN read-only as before. Owner can enable inventory on a new outlet via the session for that outlet; no upgrade-in-place of previously enabled inventory. Approval of own PO and own count is rejected. Owner/manager can cancel PO including remaining quantity after partial receipt; received stock remains untouched. Only OPEN/PARTIAL PO can receive. Strict profile rejects direct COUNT and restricts WASTE to owner/manager. Legacy non-strict profile remains test-only and intentionally does not require approval. This is role-based maker/checker for online single SQLite authority, not a portable signed offline approval grant.

## API changes
Prefix `/api/v1/inventory/:tenantId/`. POST requires `commandId` and exact payload keys, idempotency scoped to outlet + actor and exact body. GET returns bounded listing with truncation flag. Same command replay returns previous result, new command with stale version fails. All state/stock/audit/command mutations are atomic within one SQLite DB. Session is revalidated on every request.

| Method/path | Additional payload or output |
|---|---|
| POST enable | `{}` owner in previously unenabled outlet |
| POST purchase | unchanged contract, now PENDING/version 1 in strict profile |
| POST approve | `{orderId,version,reason}` PENDING -> OPEN |
| POST cancel | `{orderId,version,reason}` PENDING/OPEN/PARTIAL -> CANCELLED |
| POST return | `{receiptId,ingredientId,qty,reason}` qty in original purchase unit, credit at original receipt price |
| POST transfer | `{destination,lines:[{ingredientId,qty}],reason}` qty in base units |
| POST transfer-receive | `{transferId,version}` full receipt in destination outlet session |
| POST count-submit | `{lines:[{ingredientId,expectedQty,expectedRevision,countedQty}],reason}` |
| POST count-apply | `{countId,version,reason}` independent reviewer, recheck all revisions |
| POST count-reject | `{countId,version,reason}` independent reviewer |
| GET transfers | incoming/outgoing within session outlet, status, lines, value, version |
| GET counts | count snapshots/review status for session outlet |
| GET valuation | per ingredient qty, value or null, knownConsumptionCost, unknownConsumedQty |

Supplier return is capped to cumulative quantity on original receipt and physically available aggregate stock. It does not identify lots, adjust original PO receipt quantity, or create payable/credit note accounting. Returned credit at original price can differ from moving-average carrying cost. Transfer dispatch checks matching ingredient ID, base unit, exact name, active destination and strict profile; removes source stock immediately, records immutable outgoing movement and in-transit record. Only destination session may receive; full batch only. Transfer value is source carrying value at dispatch, including null. Destination stock and value unchanged until receipt. No cancel/partial arrival/lost cargo workflow; in-transit must be reconciled manually by operators until a corrective workflow exists. No cross-tenant transfers. Stock count submission freezes expected quantity and revision per listed ingredient; other movement invalidates approval even if balance matches again. Apply checks all lines and rolls back on any stale line. No full warehouse freeze, blind count, multi-stage recount, or batch/expiry tracking.

## Valuation
Replay immutable movements ordered by SQLite rowid per ingredient. RECEIVE adds receipt purchase cost, TRANSFER_IN adds dispatched carrying value, positive unpriced count makes pool unknown. Negative movements remove weighted-average carrying value using BigInt half-up allocation; final depletion removes exact remaining amount, restores known zero if exhausted. Null propagates until depleted; never assume unpriced stock free. Transfer preserves value in transit and destination when source cost known; count increases unknown. `knownConsumptionCost` is cumulative known cooking consumption cost, `unknownConsumedQty` tracks separately; not recognized COGS, net profit, inventory subledger posting or finance report. Supplier credit and carrying cost not reconciled into AP yet. No period filters, FIFO, tax, landed cost, expiry/lots, material production/yield, journal postings or valuation checkpoints. Reports replay full history and are not scale-tested. No direct local cash POS deduction.

## Release gates
No new inventory UI, PostgreSQL schema/runtime, cloud synchronization or framework/native build. Actual registry ping EAI_AGAIN; Android SDK/ADB and Docker unavailable here. Existing financial and shared authority gates remain open. This release does not imply product acceptance, secure multi-host operation or production readiness.
