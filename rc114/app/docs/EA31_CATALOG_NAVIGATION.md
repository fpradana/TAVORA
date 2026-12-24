# EA31 — Catalog workbench & live navigation

Baseline: EA30. Scope: web usability, no API/database/business logic changes. All demo profiles remain unchanged; no new dataset.

## Changes
- Shared catalog controls (name/SKU search, category, active state, sort order) drive both gallery and table. CSV exports only filtered rows in the same order. For the unified catalog only, independent table sorting/search is replaced by the shared controls. Legacy catalog and other tables retain existing behavior.
- Navigation groups may collapse; localStorage preference is cosmetic. Current group reopens on entry. Search temporarily reveals matches in collapsed groups; Escape resets search, and no matches get an explicit message. Compact desktop icon rail reveals all allowed links.
- KDS and service search can stay focused while a polling refresh runs. Selection/caret is restored if DOM replacement is needed. Search changed during a fetch causes that update to be skipped. Other focused controls still pause polling; pending commands keep existing protection. Poll interval stays five seconds.
- Minor catalog/toolbar visual hierarchy, spacing, navigation density. No global visual redesign or new custom font.

## Verification
Use QA_EA31_CRITICAL_FINAL.log, QA_EA31_BROWSER_FINAL.log, QA_EA31_IMAGE.log and browser screenshots. Chromium harness uses real HTTP/SQLite through a bridge with simulated storage and navigation. CSV test captures generated Blob, not physical download. No Windows, Android, physical printing or AI inference verification. Full regression not run. Original QA logs retained as historical evidence only.
