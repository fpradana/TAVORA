# EA284 — Cold operational health and inventory reconciliation

Baseline EA278: 2,699 files verified. Synthetic local closed pilot only.

## Changes
- EA279: combined `health-check` under one cooperative stopped-server lock and one read-only SQL snapshot; separate SQLite, finance and inventory check results.
- EA280: supervisor-readable status and fixed diagnostic codes; no web dashboard, no new API or authentication bypass.
- EA281: block incomplete profile, distinguish NOT_RUN from VERIFIED, preserve existing lock and main database. No automatic repair.
- EA282: replay all scoped stock movements in recorded rowid order using exact integer arithmetic and moving weighted average; compare each movement's expected posting with the existing journal, including zero-value no-post cases. Match aggregate inventory value. Check receipt quantity/unit factor and stock bounds. Verify selected offline cost/usage references, allocation balances and unsealed reservation quantities.
- EA283: nine new tests (seven stopped-server checks and two extensions of real signed offline inventory/allocation flows), expanded independent UAT.
- EA284: regression and consolidated verified distribution.

## Use
Stop server normally. Preserve the original and a verified pre-upgrade backup; operate on a disposable synthetic copy. Extract EA284 to a new ordinary directory. Run `VERIFY_TAVORA.cmd` first.

`BACKUP_TAVORA.cmd health-check "C:\TavoraData\pilot-copy"`

Exit 0 means all three selected checks verified; exit 1 means blocked. Each check has a separate status. If SQLite fails, finance and stock are NOT_RUN. If financial completion is unavailable, inventory is NOT_RUN because this stock check requires financial journals. If finance reconciliation fails but SQLite and the required profile are available, the stock check still runs. A valid empty ledger can pass. Output contains only fixed scope/codes and record counts, not monetary amounts, names, credentials or record IDs. SQLite may manage sidecars; not forensic imaging. Do not remove the RUNNING.lock, WAL/SHM, or edit records to clear a warning.

| Inventory code | Supervisor action |
|---|---|
| INVENTORY_PROFILE_REQUIRED | Confirm strict synthetic stock profile; do not enable modules merely to silence the check. |
| STOCK_MOVEMENT_INVALID | Preserve receipts, stock counts, transfers and movement records; compare to a verified snapshot. |
| STOCK_NEGATIVE_OR_LIMIT | Review sequence of movements and quantity/valuation limits. |
| STOCK_VALUE_UNKNOWN | Investigate unpriced opening/transfer movement; do not invent a cost. |
| STOCK_JOURNAL_MISMATCH | Escalate to authorized financial reviewer; compare movement and journal in read-only reports. |
| STOCK_ALLOCATION_INVALID | Compare frozen grant, event evidence, usage and device/outlet scope. |
| STOCK_RESERVATION_EXCEEDS_BALANCE | Inspect unsealed grants and physical availability; do not revoke or release solely to make figures agree. |
| STOCK_OFFLINE_COST_MISMATCH | Compare accepted signed sale, frozen recipe cost and stock movement; do not replay payment to recreate a missing snapshot. |
| LOCAL_FILE_OR_DATABASE_ERROR | Review local access/schema on disposable copy; raw error deliberately excluded. |

Finance codes and prior recovery procedure: EA278_FINANCE_DIAGNOSTICS.md and EA272_RECOVERY_SECURITY.md. No new posting algorithm or schema. Prior `finance-check` and `integrity` remain available.

## Limits
A targeted logical reconciliation, not full inventory audit or security attestation. Checks recorded movement and expected journal correspondence; they cannot prove real physical stock, every source document, completeness of historical economic events, recipe validity, all purchase/transfer/count lifecycle transitions or signed event authenticity. Only the metadata-selected outlet is checked; cross-outlet transfer counterparts are not independently reconciled. Legacy revenue-only offline sales have no claimed cost. Diagnostic materializes selected outlet rows in memory; large production history scalability is unverified. Cooperative lock is not protection against hostile local administrators. No browser UI dashboard, new web visual acceptance, Android build, Windows hardware or printer acceptance. No commercial freeze; production NO_GO.
