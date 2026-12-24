# Integration audit and decisions — 0.10.4
## Targeted source review (not full runtime audit)
| Finding | Change | Evidence |
|---|---|---|
| Runtime health used Prisma migration admin URL | Health and runtime use scoped pg pool; schema guard rejects super/bypass membership and missing FORCE RLS/ownership conditions on 11 tables | Source syntax only; SQL not run |
| Router peers added only after initial npm install | Declared dependencies; Expo install --check rather than automatic --fix | Workspace manifest test; compatibility not executed |
| No explicit reproducible lockfile flow | npm ci if lockfile exists, npm install otherwise; no override flags | Source reviewed; lockfile absent |
| Windows startup required manual env copy | SETUP copies only missing .env files, leaves existing values | Script not run on Windows |
| No actual platform diagnostic | Node/npm/DNS/Docker/JDK/ADB/SDK detection and sanitized report | Linux diagnostic executed; Windows not run |
| Native test path not explicit | Android emulator + adb reverse USB; bundle export separate from APK | Scripts prepared only |
| RLS test only SET ROLE | Additional direct runtime login and missing scope checks | SQL not run |
| Independent receiver baseline manually seeded | Signed lifecycle initial shift/order events, trusted catalog resolver, atomic receiver replay | 15 lifecycle integration checks plus 1 manifest check; no HTTP transport |
| No case-level baseline mapping | 186 rows incl related test names, no acceptance PASS | Generated from actual QA log |

### Lifecycle laboratory contract
`lifecycleSource(engine,{identity,privateKey,now})` requires an empty baseline on first bind, LOCAL stream and pinned Ed25519 key. Optional POS hook appends SHIFT_OPEN/ORDER_CREATE event inside same SQLite transaction. Export is signed at send time; this is not historic authorization proof. Order event transmits selection IDs, quantities, version, order type and submitted total; no full untrusted catalog snapshot. `LifecycleReceiver` pins identity/key and uses separately configured resolver for trusted historical catalog. Each batch validates scope/signature/order/time, recalculates selections and totals, writes receipt in same transaction, rejects replay conflicts. Then existing FinancialProjection independently replays advanced captures and approval events. Lab stops bootstrap once advanced journal or legacy payment exists. Direct source wrapper disallows unjournaled lifecycle mutations; other code paths can bypass the lab wrapper, so never treat this as production enforcement. Initial held orders cannot progress without separately implemented state change. Multiple shifts, cash movements, void/recall, legacy payments, mixed ordered lifecycle+financial streams, authority epochs, signed server acknowledgments, durable native keys, trusted clocks and reconciliation remain open. No lab acknowledgment updates the production outbox.

### Dependency references
- https://docs.expo.dev/versions/v58.0.0/ (SDK 58, React Native 0.88, React 19.3, Node 22.13)
- https://docs.expo.dev/router/installation/ (router peers)
- https://docs.expo.dev/versions/v58.0.0/sdk/dev-client/
- https://docs.expo.dev/versions/v58.0.0/sdk/constants/
- https://docs.expo.dev/versions/v58.0.0/sdk/screens/
- https://docs.expo.dev/versions/latest/sdk/safe-area-context/
- https://docs.expo.dev/versions/latest/sdk/status-bar/
The selected dependency ranges are provisional until npm resolves and Expo compatibility check passes. No claim that SDK or package security is fully audited. No change to financial allocation helper or refund allocation workflow in this version.
