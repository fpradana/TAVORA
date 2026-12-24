# EA278 — Cold financial reconciliation and supervisor incident triage

Scope: synthetic local closed-pilot candidate. Baseline EA272. No production acceptance, external accounting audit, physical-device or full security audit.

## Changes
- EA273: extract the existing authorized financial report computation into a reusable read helper without changing online API authorization, payload or posting logic. Add an independent journal-entry check: supported accounts, positive safe integer debit or credit, one-sided lines, valid UTC metadata, matching journal ID and balanced entries. Aggregate balance alone cannot hide compensating errors.
- EA274: expose a stopped-server financial diagnostic via the existing BACKUP_TAVORA command. Fixed diagnostic codes and journal count only; no amounts, paths, tokens, account identities, raw errors or record content.
- EA275: supervisor triage guide below. A healthy SQLite check does not imply a healthy financial report. No new dashboard UI is claimed.
- EA276: block invalid profiles, active lock, structurally corrupt databases, disabled/incomplete financial module and failed ledger checks. Use one read-only SQL transaction under the cooperative lock. No automatic correction, no journal insertion, no deletion of existing locks. SQLite may still manage sidecar files; this is not forensic imaging.
- EA277: seven new automated tests, including intentionally corrupted journals, unsupported account data, unmatched bank/payable balances and restore; expand independent UAT. Review release gaps without claiming new module completeness.
- EA278: regression and verified source consolidation.

## Usage
1. Stop server normally. Preserve original and verified pre-upgrade backup; work on a disposable synthetic copy. Extract EA278 in a fresh ordinary directory and verify its manifest.
2. `BACKUP_TAVORA.cmd integrity "C:\TavoraData\pilot-copy"` checks SQLite/foreign keys/outlet scope.
3. `BACKUP_TAVORA.cmd finance-check "C:\TavoraData\pilot-copy"` checks individual journal entries and existing financial-report reconciliation for the metadata-selected outlet. Exit 0 means these checks passed; exit 1 means blocked. Empty valid ledgers may pass with zero entries. No server or login bypass is created: this is a local filesystem-owner operation, like the existing cold backup.
4. Keep the sanitized output, source version and reproduction steps. Never share the underlying database or snapshot (they contain credentials and data).
5. Restart only after appropriate investigation. If restoring, use the existing cold backup/restore procedure to a fresh directory and revalidate devices. Never manually remove WAL/SHM, .next, or RUNNING.lock based on these results.

## Incident triage
| Code | Action |
|---|---|
| PROFILE_NOT_READY / SERVER_RUNNING_OR_STALE_LOCK | Stop server normally; inspect profile and lock ownership without deleting files. |
| DATABASE_INTEGRITY_FAILURE / BETA_SCOPE_MISMATCH / BETA_METADATA_INVALID | Preserve source; check a verified backup separately. Do not manually fix metadata or records. |
| JOURNAL_ENTRY_INVALID / JOURNAL_METADATA_INVALID / JOURNAL_ENTRY_UNBALANCED | Escalate to authorized financial reviewer; use prior verified snapshot and audit trail for comparison. |
| AP_RECONCILIATION_FAILED / BANK_RECONCILIATION_FAILED | Compare invoice balances or bank subledger to journals through authorized read-only reporting. |
| CASH_RECONCILIATION_FAILED / DRAWER_RECONCILIATION_FAILED / OFFLINE_DRAWER_RECONCILIATION_FAILED | Preserve settlement, remittance and offline queue evidence; no replay or cash adjustment solely to make figures agree. |
| Other named reconciliation errors | Escalate using code and reproduction steps; do not assume the source of the mismatch. |
| FINANCE_COMPLETION_REQUIRED | Diagnostic not applicable to an incomplete legacy financial profile. |
| LOCAL_FILE_OR_DATABASE_ERROR | Investigate local permissions/schema using disposable copy; raw errors deliberately excluded. |
| JOURNAL_AND_SUBLEDGER_CHECKS_OK | Selected checks passed; continue independent UAT, do not treat as accounting sign-off. |

## Limitations
This reuses existing report reconciliation for bank, AP, cash, drawer, refund, transfer, simulated digital clearing and offline drawer where enabled. It does not independently prove inventory valuation, revenue completeness, every journal's underlying economic event, all tenants/outlets, statutory compliance, or resistance to a hostile local administrator. No auto-repair. No new financial module, schema, API contract, settlement algorithm, runtime native or paid dependency. Android build and hardware acceptance remain separate. The cooperative lock cannot prevent arbitrary external database edits. Windows physical acceptance remains outstanding.
