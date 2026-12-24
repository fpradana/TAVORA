# TAVORA DEV 0.91 — feature parity & gap audit

Runtime unchanged from 0.90.27. Audit covers all baseline PRD IDs and all formal QA case IDs. Reviewed source tree, representative files, route declarations, current release documentation and QA logs. Reproducible audit generator: `python scripts/audit-091.py` (uses current log; no external dependencies). It verifies source/test path existence, baseline coverage and creates CSV registers and JSON summary. It is not an exhaustive source-code security audit or a device acceptance runner.

| Scope | Requirements |
|---|---:|
| Unified partial | 31 |
| Native source with related protocol/lab evidence | 19 |
| Separate lab/legacy only | 13 |
| No implementation identified | 4 |
| Total | 67 |

42 P0 partial; 13 P1 partial and 1 P1 missing; 8 P2 partial and 3 P2 missing. Missing: TAB-004 reservations, PROD-001 production batch, WEB-001 QR menu/self-order, WEB-002 external delivery. 186 formal cases NOT_RUN. The runtime remains cash-only unified, dedicated offline mode separated, and simulated mixed tender separate.

The route inventory records 37 Expo source routes, 4 Next page files, 27 owner lab navigation declarations (some profiles hide entries); not a full deep-link/navigation test. Source route names can differ from PRD routes; do not infer parity from count. Existing back-office UI still has capped lists, fixture-only browser coverage and same-tab refund recovery. No UX sign-off.

Fresh `npm test` run: see `QA_FULL_091.log`, 936/936 PASS; baseline Chromium fixture evidence 109/109 is not rerun here. No APK, no native runtime, no live browser acceptance, no PostgreSQL/RLS or physical hardware acceptance. Release NO-GO. See `RELEASE_GATES_091.md` for ordered closure and the proposed narrow beta scope.
