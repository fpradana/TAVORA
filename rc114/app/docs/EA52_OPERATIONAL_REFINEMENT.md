# EA47–52 — Operational refinement (synthetic local pilot)

Baseline: EA46 ZIP extracted into a new directory. One consolidated release, no intermediate ZIPs or paid dependencies. No financial-rule, API, database schema, or native source changes.

- EA47: targeted visual audit and shared palette/spacing treatment for dashboard, inventory, procurement/finance summaries and ops. This is not a full art-direction overhaul.
- EA48: exact selected-period daily rows (date, gross, count, rounded average), sortable and CSV-exportable through the existing filtered-data mechanism. Chart and table use the same authenticated API response. Negative balances are marked explicitly and meters show absolute magnitude. Numeric money sorting uses the actual integer where available rather than parsing formatted labels.
- EA49: combined ingredient name/ID and stock-status filters, name/priority order, live row count, one-click reset; CSV matches current filtered rows. Prioritizes empty available stock ahead of low stock. Procurement/finance card treatment and shared table empty/sorting fixes; no new approval or payment contract.
- EA50: KDS age filters (15+ or 30+ minutes, server time; triage only, not a configured SLA) and readable age emphasis. Receipt search and sort survive polling, including focus/selection. Invalid/insufficient tender disables payment; exact cash and smaller suggested denominations remain available. Server still validates every transaction.
- EA51: responsive screen-only refinements, touch targets, restrained transitions with reduced-motion respect; no receipt-print stylesheet changes.
- EA52: focused browser checks and full baseline regression, distribution manifest and updated launch instructions. See QA evidence for actual outcomes.

## Host acceptance (not run here)
1. Extract to a new folder. Verify package before start. Preserve and back up previous data; never point to production.
2. Dashboard: choose 7/14/30 days; compare daily table and graph; filter, sort and export; CSV scope is displayed rows only.
3. Stock: combine name/ID and low/empty status; switch sorting; reset; verify CSV and detail drawer.
4. Kitchen: use age and station filters together, wait for auto-refresh, reset. Receipt: preserve query and sort during refresh.
5. Checkout: invalid or insufficient tender cannot be submitted; exact tender enables payment; complete once and check receipt. Test voucher/loyalty and recovery as in EA40 matrix.
6. Check Windows, phone LAN, actual printer and device/native gates separately. No production readiness claim.
