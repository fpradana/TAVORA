# EA59–EA64 — workspace experience

Baseline: EA58 full source. Web closed pilot only; no new paid dependency or schema, server or settlement algorithm change.

- Outlet overview separates cumulative balances from period-based shared payment charts. Quick links retain existing role filters.
- Chart supports gross payment, count and rounded gross/count (0 on days without transactions); selected-day panel exposes daily gross, count, average and difference from the previous day in the selected period, not a percentage or profit. First day has no comparator. Keyboard arrows/Home/End and bounded previous/next controls navigate dates. Period refresh retains existing behavior (new selection and gross default).
- Table density is a non-sensitive browser preference, not a user permission or financial setting. Comfortable is default; compact is optional, table-only, hidden on non-table pages. Does not change columns, filtering, sorting or export.
- Cashier bill list can sort by server order, nominal ascending/descending or table name. Filtered total sums only visible open bills, separately from all open bills. Search and sort retained during polling within the same page; not persisted across a full reload. Reset clears both. Polling guard rejects stale renders if the sort changes mid-request.
- Scoped CSS for responsive control groups, keyboard focus, reduced-motion-aware transitions. Customer menu and kitchen business workflows unchanged. Not a total design overhaul; no claim of comprehensive WCAG compliance.

See `docs/qa_ea64/RESULTS.md` for executed tests and limitations. Windows, physical phone LAN, printer, Android APK, iOS, production and real payments remain unverified. Use synthetic data on trusted local network only. HTTP LAN remains unencrypted.
