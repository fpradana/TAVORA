# EA71–EA76 — Outlet configuration and cold backup

Base: EA70, original package manifest matched. Scope: focused release blockers, not a complete feature-parity audit or design freeze.

| Iteration | Implemented / checked |
|---|---|
| EA71 | Reviewed beta launch, admin, public menu and existing SQLite backup; identified missing branding editor, incomplete demo-directory restore, stale labels. |
| EA72 | Authorized outlet display-name edit (OWN/MGR without device), existing outlet version check, immutable replay record, audit transaction; no new schema. |
| EA73 | Back Office > Administrasi > Profil outlet, field validation, versioned update and read-only code/timezone/mode/cutoff/stock policy. Branding is name only; no logo, color or theme configuration. |
| EA74 | Complete cold synthetic beta snapshot, checksum and database verification, restore into new directory with session revocation, diagnostic output without raw credentials. |
| EA75 | Re-ran Android host preflight for offline/shared profiles. Lockfile, SDK and JDK still blocked; no native code/build change. |
| EA76 | Consolidated distribution and QA evidence. |

## Outlet profile
Name is 1–80 trimmed characters; control characters, angle brackets and selected bidi formatting controls are rejected. The public menu returns only outletName. The version check prevents stale changes; same command ID/payload/actor replays, conflicting payload or actor is rejected. Audit insert failure rolls back the rename. The change uses the existing `outlets.version`; operational fields remain read-only and existing catalog/recipe/settlement logic is unchanged. Reload the Customer Menu to see the new name. A stale editor must reload; do not keep submitting the old version.

## Backup & restore (synthetic only)
The older `RUN_UNIFIED_BACKUP.cmd` covers the unified DB and operator token only. The EA76 cold workflow also preserves required beta state and local demo credentials plus optional rich/commercial/live history metadata. Product images are stored in the database. Unknown files cause backup to stop rather than silently omit data. The source `RUNNING.lock` is acquired with exclusive create, released only by the tool that acquired it, and never bypassed. A stale lock requires manual investigation. Stop all server and other DB writer processes before backup. SQLite backup uses the existing validated snapshot helper. All known metadata and the inner manifest are hashed. Verification checks scope, integrity and hashes, but a manifest is not a signature. Keep backups private; they contain credentials, data and payment simulation history. No cloud services or encryption are provided. The host directory must be controlled by the same trusted user.

Examples (PowerShell, parent paths already exist):
```
.\BACKUP_TAVORA.cmd diagnose "C:\Tavora\data"
.\BACKUP_TAVORA.cmd snapshot "C:\Tavora\data" "C:\Tavora\backup-01"
.\BACKUP_TAVORA.cmd verify "C:\Tavora\backup-01"
.\BACKUP_TAVORA.cmd restore "C:\Tavora\backup-01" "C:\Tavora\restore-test"
.\START_TAVORA.cmd --existing-data "C:\Tavora\restore-test"
```
Do not run source and restored clone simultaneously or reconnect a device with pending commands to restored data. Restore rolls back history to snapshot time, revokes staff sessions, clears LAN ownership/session records, does not rotate all device keys or invalidate all offline grants, and requires offline state revalidation. It does not replace an existing directory. Test with disposable synthetic data only; no production disaster recovery claim.

## Release acceptance
Read `EA76_TESTER_MATRIX.csv`. Node regression, HTTP-bridge browser, Windows host, actual browser navigation, real phone LAN, Android build/device, iOS, and physical printer are separate gates. Android preflight results are in `qa_ea76/android-readiness.json`; native source still 0.90.27. No production release.
