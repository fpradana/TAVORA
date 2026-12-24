# EA272 QA evidence

Baseline EA266 source verified: 2,663 files MATCH. The final application changes were included in the full Node run on Linux, Node 22.16.0.

| Suite | Files | Pass | Total |
|---|---:|---:|---:|
| Critical | 62 | 246 | 246 |
| Media | 2 | 4 | 4 |
| Extended | 51 | 943 | 943 |
| Total | 115 | 1193 | 1193 |

No failed, skipped, todo or cancelled tests. See `summary.json`, `critical.tap`, `media.tap`, `extended.tap`. The focused run of EA272 plus inherited EA37, EA76 and unified workspace tests was 19/19; these overlap full regression and must not be added to the total.

New tests (6): LAN expiry/rollback boundary; running-server lock preservation and cold check including unchanged main SQLite hash; redirected/nested backup targets; hardlinked metadata and backup DB; scoped metadata mismatch and sanitized diagnostics; verified restore, reopen, and preserved original snapshot. Linux fixture only, no actual Windows junction or physical phone verification. The cold diagnostic checks SQLite integrity/foreign keys and active outlet metadata scope; no credential validation or financial reconciliation. Cooperative lock, not a hostile-local-user sandbox.

Android readiness rechecked on this host; both profiles staged, lockfile/registry/SDK/ADB/JDK 17 blocked. No APK, native render, physical device or printer acceptance. UAT template validator reports 51 NOT_RUN. No browser acceptance performed in this batch. Production NO_GO; synthetic web closed pilot candidate only.
