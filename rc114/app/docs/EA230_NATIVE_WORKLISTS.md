# EA230 — Native operational worklists

Baseline EA224. Source-only synthetic pilot. Native runtime version remains 0.90.27; this is not an APK or a device acceptance result.

## Scope
- EA225: shared cashier search by table, menu and request/order ID, loaded request and bill counts, distinct filtered empty results. Existing mutation revision and pending-command checks are unchanged. Search applies only to the loaded snapshot; it is not a server search.
- EA226: shared waiter search by name/SKU/category, active category and area filters. The chosen table and saved draft are independent of these view filters. The selected product configuration is retained when filters hide its card. Existing validation, saved-draft storage and atomic command submission are unchanged.
- EA227: shared KDS and serving worklists with station, search and (KDS only) status filter. Counts describe the loaded queue, and the selected station remains visible as a control even when polling returns no tickets at that station. Serving remains restricted to READY tickets. Existing truncated queue warning and action authorization are retained.
- EA228: offline synchronization diagnostics: unacknowledged count, conflict count, remaining count, oldest sequence, filter and exact sequence selection. Only currently loaded positive integer sequence IDs may be chosen for a report. No event is marked acknowledged, removed, or automatically resent by a view filter. The existing report action is still authoritative and requires online identity.
- EA229: refreshed staging preflight and additional device acceptance checklist. No dependencies, API, schema, settlement logic or native package version changed.
- EA230: regression, type/syntax checks and source package integrity.

## Device acceptance
Open an isolated lab using `docs/EA218_NATIVE_RECOVERY.md`. Review `docs/EA230_NATIVE_DELTA_UAT.csv` with the previous native matrices. The added source changes have not been rendered on React Native. Filter controls use existing accessible buttons; contrast, wrapping, focus, long names, keyboard, and touch behavior require device verification. Counts are not complete server-wide metrics. No real payment, printer, or offline device certification is implied.

## Upgrade / rollback
Extract to a new directory. Run VERIFY_TAVORA.cmd before setup. For the web pilot, CHECK_TAVORA.cmd and START_TAVORA.cmd; for native, CHECK_ANDROID_READINESS.cmd --registry. Use a fresh stage directory; never edit a previous stage marker to bypass source verification. Keep EA224 and verified database backup. Do not reset local SQLite or SecureStore with pending transactions. No production approval.
