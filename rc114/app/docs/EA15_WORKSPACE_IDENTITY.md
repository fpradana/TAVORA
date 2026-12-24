# EA15 — Workspace identity refinement (local synthetic preview)

Based on EA14. Dashboard: distinct green analytical surface, highest gross payment day and count of dates with transactions calculated from server-returned period; ranking is below chart for 14/30-day periods; horizontal scrolling remains available for narrow displays and 30 days. Gross shared payments before refunds, not net revenue. Inventory: monitoring card derived from server low-stock flags, available quantities and minimum; at most four alerts, full low-stock table via existing filter; limited to loaded records. Cashier: separated inbox and bills accent, clear active total. KDS: high-contrast dark work surface, high-contrast action buttons, oldest timestamp first within each existing status/station group; missing timestamps sort last; timestamp ties by ID, no enforced kitchen priority or transaction change. Service has visual accent only. Customer: small price, selection and CTA refinement. No backend API/schema, seed, launcher, or financial mutation changes. Existing EA14 interaction functions preserved.

## Evidence
- `EA15_CRITICAL_QA.log`: 72 passing tests, TAP summary, before final visual/hint refinement. Final syntax checks run separately.
- `EA15_BROWSER_QA.log`: 7/7 bridge scenarios (real synthetic premium DB, simulated browser storage/routing). Includes server period, inventory filter and mobile, EA14 drawer, rail, feedback and customer cart.
- `EA15_KDS_QA.log`: 3/3 browser fixture scenarios, including oldest-first ordering, lane filtering, narrow display; no actual kitchen mutations in this fixture.
- `screenshots_ea15`: rendered browser evidence. KDS fixture, dashboard and inventory real synthetic data.

Use `RUN_BETA_PREMIUM_DEMO.cmd` (PowerShell: `./RUN_BETA_PREMIUM_DEMO.cmd`). No automatic modification to existing tester data; premium seed remains 10 products and 68 sales. No external upload, active-table seed, bundled font, extended finance drawer or full redesign of every page. Windows, full regression, native, physical printing and complete browser ops workflow not repeated. Local synthetic testing only. No production readiness claim.
