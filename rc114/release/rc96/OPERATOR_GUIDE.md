# RC96 — Local synthetic operator guide
Extract a new folder; retain old package and data. Run CHECK_TAVORA_RC96.cmd then START_TAVORA_RC96.cmd from root. Open printed loopback URL. Use only generated synthetic accounts in OPS_DEMO_LOCAL.json. Keep credentials and backups private. Use distinct browser profiles for each role. Never expose port 4310 to internet. Stop normally with Ctrl+C.

## Smoke workflow
Owner checks catalog, inventory, outlet. Cashier opens synthetic shift. Waiter sends request; cashier accepts; kitchen prepares and marks ready; waiter serves; cashier settles synthetic bill and views receipt; owner reconciles reports. Test reservations with synthetic guest; production with inventory and recipe; delivery simulator only with synthetic secret, manager review and explicit admission. Detailed module guides in RC54/60/66/72/78/84/90. No real transactions.

## Cold backup and recovery
After safe shutdown, from root Command Prompt (replace paths with actual directories, destination parent must exist and destination must not exist):
```
app\BACKUP_TAVORA.cmd health-check "C:\Tavora\app\demo-data\beta-restaurant-demo"
app\BACKUP_TAVORA.cmd snapshot "C:\Tavora\app\demo-data\beta-restaurant-demo" "C:\TavoraBackups\snapshot-01"
app\BACKUP_TAVORA.cmd verify "C:\TavoraBackups\snapshot-01"
app\BACKUP_TAVORA.cmd restore "C:\TavoraBackups\snapshot-01" "C:\TavoraBackups\restored-01"
app\BACKUP_TAVORA.cmd health-check "C:\TavoraBackups\restored-01"
```
Restore revokes sessions; login again; offline devices need revalidation. Recovery launch: verify package/source, then `app\START_TAVORA.cmd --manual-login --existing-data "C:\TavoraBackups\restored-01"`. Do not launch while another instance occupies port 4310. Stale lock or .next file: preserve entire directory, record sanitized error code; do not delete to force startup. No migration or production reversal.

## Evidence
Copy release/PILOT_TESTER_COPY.csv outside source. Record tester, date, actual result, OS/browser, severity and sanitized evidence. 60 of 66 original pilot cases are proposed required local web cases; six external/native/LAN cases not waived. Keep NOT_RUN if not performed; formal 186 is separate.
