# EA272 — Recovery security and pilot support

Scope: targeted review of the local synthetic pilot; not a full security audit, accounting audit, device acceptance or commercial design freeze.

## Changes
- EA267: audit the launcher, unified snapshot and beta cold-backup trust boundaries. EA266 path checks were not applied consistently to standalone backup/restore. Apply path-chain checks to source and destination, including dangling symlinks and redirected ancestors.
- EA268: LAN order ownership and recovery recheck session issuance/expiry inside the serialized read transaction. A token which was accepted at request entry but expires before the read cannot reveal a recovery list. Order ownership returns false; recovery returns LAN_JOIN_REQUIRED. Existing order reservation, request idempotency and session storage are unchanged.
- EA269: add `BACKUP_TAVORA.cmd integrity DATA_DIRECTORY`. This checks SQLite integrity, foreign keys and active outlet scope of the beta metadata. It requires a stopped server, holds the cooperative RUNNING.lock and opens SQLite read-only. It reports fixed status codes, not IDs, paths, credentials, database contents or exception strings. It is not a financial/subledger reconciliation or credential validation, and does not prove a database is safe for production.
- EA270: reject hardlinked source/backup files and linked SQLite sidecars, nested destinations and redirected destination ancestors. No overwrite. Preserve source, existing locks, incomplete setup and unexpected data. Unified live snapshot behavior remains supported; for beta use the cold-backup wrapper exclusively. A successful restore still revokes staff/LAN sessions and requires offline-device revalidation.
- EA271: new three-case UAT delta for backup paths, cold integrity, session expiry. Update structural review wrapper; independent UAT is still NOT_RUN. No new application modules or financial feature completion claimed.
- EA272: regression and single verified source archive. See `qa_ea272/RESULTS.md` and TAP evidence.

## Safe pilot recovery
1. Stop the server normally. Keep the EA266 source and a verified pre-upgrade backup. Never delete a lock or WAL/SHM by guessing. Do not operate on a real restaurant's only copy.
2. Extract EA272 in a fresh ordinary folder; verify with `VERIFY_TAVORA.cmd`. Run `CHECK_TAVORA.cmd` before starting. Use Node 22.x >=22.13.
3. Run the cold check:
   `BACKUP_TAVORA.cmd integrity "C:\TavoraData\pilot-copy"`
   `VERIFIED` means only SQLite integrity, foreign keys and selected metadata outlet scope passed. `BLOCKED` means do not proceed by guessing. It creates/removes a cooperative lock and may allow SQLite to manage sidecars; it is not a forensic read-only image acquisition. Do not use while another process edits the database.
4. For actual backup/restore, use `BACKUP_TAVORA.cmd snapshot SOURCE NEW_DEST`, `BACKUP_TAVORA.cmd verify SNAPSHOT`, `BACKUP_TAVORA.cmd restore SNAPSHOT NEW_DEST` with normal directories. Never overwrite. Do not share snapshot contents, which contain credentials and data. Share only reviewed sanitized diagnostic reports.
5. Follow EA266 and EA206 pilot guides for normal startup and workflows; use EA260 for offline synchronization. Revalidate offline devices after restore.

Filesystem checks protect cooperative local usage, not races against hostile local administrators, concurrent manipulation outside TAVORA or all Windows filesystem edge cases. Linux fixtures only; Windows junction and NTFS acceptance pending. LAN HTTP still unencrypted; trusted private synthetic networks only. Android build/device gates, printer, iOS and independent UAT remain open. No production release.
