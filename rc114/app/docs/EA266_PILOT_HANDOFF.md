# EA266 — Deployment guardrails & support handoff

Scope: synthetic closed web pilot only. Native runtime and financial business logic unchanged. This is a targeted release gap review, not comprehensive requirement recertification. Use the previous EA206 pilot guide for existing workflows and EA260 offline recovery guide for native synchronization.

## Changes and scope
- EA261: inspect deployment and recovery boundaries. Read-only preflight previously checked the target directory itself, but not every ancestor; existing SQLite sidecars and interrupted metadata were not checked by launch.
- EA262: inspect all path ancestors before provisioning, including dangling symlinks. Reject existing linked or non-regular owned files (including SQLite WAL/SHM/journal) and `.next` remnants before the database opens. Direct `startBeta` receives the same guard under its RUNNING.lock. Do not delete, replace or repair data automatically.
- EA263: `SUPPORT_TAVORA.cmd DATA_DIRECTORY` provides fixed metadata-only diagnostics. It does not read SQL contents, export logs, collect credentials, print paths, contact a server, or mark device acceptance. Review output before sharing. It is not a database integrity checker.
- EA264: test redirected ancestor, dangling symlink, hardlinked database/sidecar, interrupted write, case aliases and symlinked sidecars, support report privacy, clean profile reopen. The guard is intended to prevent accidental local path redirection; not a race-proof sandbox against a hostile local administrator or concurrent filesystem manipulation. Linux test host only; Windows junction/NTFS behavior still needs independent UAT. Paths through junctions or symlinks are intentionally rejected; extract into ordinary user-owned directories.
- EA265: expanded web UAT template (48 tasks, all NOT_RUN) and structural validator wrapper. Previous native delta UAT and baseline acceptance remain separate.
- EA266: regression and single archive. No new API, schema, native runtime, settlement algorithm, external service or paid dependency.

## Tester installation
1. Extract into a fresh regular directory, keep EA260 and its backup. Run `VERIFY_TAVORA.cmd`, require MATCH. This is byte verification, not signed release authentication.
2. Use Node 22.x (minimum 22.13). Run `CHECK_TAVORA.cmd`, then `START_TAVORA.cmd`. Staff is localhost only. Synthetic data only. No cloud required for web pilot.
3. To open an existing disposable copy, use `CHECK_TAVORA.cmd --existing-data "C:\TavoraData\pilot-copy"` then `START_TAVORA.cmd --existing-data "C:\TavoraData\pilot-copy"`.
4. If blocked, do not remove lock, WAL, `.next`, or data files. Stop server normally, verify process is stopped, and preserve the directory. For redirected paths, inspect underlying filesystem and use a verified cold snapshot restored to a new ordinary directory when eligible. If interrupted metadata exists, preserve files and escalate; do not choose which version to keep by guessing.
5. Run `SUPPORT_TAVORA.cmd "C:\TavoraData\pilot-copy"` (or `node scripts/ea266-support-report.mjs <data-directory>`). Report is metadata-only; exit 1 means data check blocked, exit 0 means metadata check ready, exit 2 usage error. No claim of DB integrity or host readiness. Only share sanitized evidence, never OPS_DEMO_LOCAL.json, OFFLINE_MOBILE_LOCAL.json, OPERATOR_LOCAL.json, database or raw log.
6. Follow EA206_PILOT_GUIDE.md and EA260_OFFLINE_SYNC_INTEGRITY.md. Backups require stopped server; restore into fresh directory, never overwrite. Avoid downgrade of a mutated database.

## Acceptance
Copy `EA266_UAT_MATRIX.csv` outside source. Record actual execution and sanitized evidence; run `node scripts/ea266-uat-review.mjs <result.csv>`. Exit 0 only means all rows were reported PASS structurally; requires independent human review. No P0 can be open for pilot progression. P45–48 are new host/supervisor cases. Keep existing 186 baseline formal cases and native device UAT separate. No sign-off implied by automated tests.

Native build: run CHECK_ANDROID_READINESS.cmd --registry on a trusted build host. Follow EA254_BUILD_AND_DEVICE_GATE.md. Do not disable TLS or bypass dependency integrity. Physical Windows, Android/iOS, printer, phone LAN, independent UAT and commercial design freeze are still open. Production NO_GO.
