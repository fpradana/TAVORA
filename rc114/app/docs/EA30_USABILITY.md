# EA30 — Cross-workspace usability

Baseline: EA29 Editable Cart. This is a web usability increment, not a comprehensive redesign or native release.

- Back Office: searchable tables have a reset control restoring search, period, status and sort to their initial defaults. CSV still exports filtered, sorted rows, not the full database. Product gallery supports independent category/status/search and name/price sorting, reset, aligned card footers, responsive toolbar. Gallery and table filters remain independent.
- KDS and waiter service: search by table, station, ticket reference or dish name, combined with station filter. Visible ticket count is separate from overall summary. Search persists across the existing automatic five-second refresh on the same page; the query does not persist through a manual page reload. Existing polling pauses during focused controls. No transition logic changes.
- Customer, cashier and waiter: selected table capacity displayed beside guest count, invalid input highlighted immediately, correction removes invalid state. Server submission checks remain authoritative. Customer cart edit, image fallback and focus mode preserved.
- No database migrations, server API changes, financial logic changes or new demo data. Use existing restaurant demo launcher; do not overwrite a previous tester database without backup.

## QA
- Critical runner: 74/74 (QA_EA30_CRITICAL_FINAL.log, final source).
- Image Studio API: 3/3 (QA_EA30_IMAGE.log).
- Browser: 6/6 cross-workspace, 7/7 customer (QA_EA30_WORKSPACES.log, QA_EA30_CUSTOMER.log). Customer suite executed before final Ops-only changes. HTTP bridge with real local backend and SQLite, simulated storage/navigation; not direct browser networking. Tests use separate temporary synthetic databases. Browser logs include summary, no full regression claim.
- Screenshots: docs/screenshots_ea30, captured from Chromium. Some screenshots have focused controls after testing keyboard/focus behavior.
- Not verified here: Windows launcher, Android APK, physical printer, complex-background AI inference, full regression, direct network browser QA. No new checkout settlement UI test this increment.
