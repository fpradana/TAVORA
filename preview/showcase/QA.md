# TAVORA Showcase — QA Checkpoint

## Scope and safety
- [x] Standalone static HTML/CSS/JS under `preview/showcase/`.
- [x] Synthetic demonstration values only.
- [x] No production API, database, payment, or customer-data integration.
- [x] Separate from native app source, production branch, and RC114 baseline.

## Iteration 1–3 — Core showcase
- [x] Three primary screens: Menu Resto, Back Office, Ops.
- [x] Responsive desktop/tablet/mobile breakpoints.
- [x] Menu search and category filters.
- [x] Customer cart quantity controls, table and guest validation.
- [x] Cashier menu filtering, item quantity controls and table selection.
- [x] Customer and cashier order confirmation with printable demo receipt.
- [x] Illustrative finance ledger CSV export.

## Iteration 4 — Back Office workspaces
- [x] Performance overview with illustrative service indicators.
- [x] Catalog availability toggle.
- [x] Stock quantity adjustment with minimum-stock warning.
- [x] Recipe / food-cost overview (explicitly illustrative).
- [x] Purchase receiving action.
- [x] Payment reconciliation example view (no payment gateway).
- [x] Purchase receiving updates matching demo stock quantity.
- [x] Catalog availability is reflected in customer and cashier menu lists.

## Iteration 5–6 — Ops workspaces and shared demo state
- [x] Cashier workspace remains available.
- [x] Receipt history search and status filter.
- [x] Cashier-created demo orders appear in receipt history as unpaid.
- [x] Customer and cashier checkout reject unavailable catalog items.
- [x] Customer checkout validates guest count between 1 and 20.
- [x] Visual hierarchy, responsive spacing, hover/focus states and card surfaces polished.
- [x] Shift open/close simulation with cash variance note validation.
- [x] Serving board with local status action.
- [x] Recovery inspection is read-only; no replay/refund/ledger mutation.
- [x] All displayed actions remain local demo state only.

## Iteration 10–12 — Shared owner / kitchen / payment flow
- [x] Customer menu checkout creates an order in the shared demo order stream.
- [x] Cashier checkout creates an order with item detail and source metadata.
- [x] Kitchen serving board derives from shared orders and advances local preparation states.
- [x] Owner dashboard KPIs derive from current order and stock demo state.
- [x] Payment reconciliation reads shared orders and updates the same local payment state.
- [x] Receipt history count reflects the current demo session.

## Iteration 13–15 — KDS and owner workspace refinement
- [x] Kitchen board split into Baru, Disiapkan, Siap and Diantar lanes.
- [x] New customer/cashier orders carry local creation timestamps for elapsed-time display.
- [x] Kitchen tickets show source, table, order items, elapsed time and next action.
- [x] Owner dashboard includes shortcuts to kitchen performance, stock and payment reconciliation.
- [x] KDS queue exposes a polite live region for assistive technology.
- [x] Responsive KDS layout and visible keyboard focus states refined.

## Iteration 16–18 — Demo persistence, analytics and onboarding
- [x] Demo orders, catalog availability, stock quantities, shift values and order counters restore from browser localStorage.
- [x] Demo interactions persist after click/change and page exit.
- [x] Reset demo control clears only the showcase's versioned localStorage key after confirmation.
- [x] Owner analytics derive paid revenue, average paid ticket, unpaid count, top-selling items and kitchen status from persisted demo orders.
- [x] Analytics avoid fabricated time trends where timestamp history is insufficient.
- [x] Guided onboarding modal explains the end-to-end customer, kitchen and owner workflow.
- [x] JavaScript syntax checked after each implementation iteration.

## Iteration 19–21 — Customer checkout and sales-ready scenarios
- [x] Customer menu cards expose an item detail dialog with price and add-to-order action.
- [x] Customer checkout now provides an order review before confirmation.
- [x] Confirmed customer orders enter the shared kitchen/order ledger; cancelled review leaves the cart unchanged.
- [x] Three demo presets are available: lunch rush, coffee shop and family dining.
- [x] Scenario loading clearly confirms that current demo orders will be replaced.
- [x] Scenario data is synthetic and persisted through the existing browser-local demo store.
- [x] JavaScript syntax checked after each iteration.

## Iteration 22–24 — Cashier and shift closeout
- [x] Cashier menu search and category filters show explicit empty-state feedback and available-item count.
- [x] Cashier menu actions expose keyboard-visible focus states and usable touch targets.
- [x] Cashier order submission rejects missing, fractional, zero, negative and over-limit guest counts.
- [x] Cashier submission rejects unavailable products and persists accepted orders.
- [x] Shift cash summary derives cash sales from paid cash transactions instead of a hardcoded sales figure.
- [x] Shift closeout validates physical cash input and requires a minimum five-character variance explanation when counted cash differs from expected cash.
- [x] Demo shift and cash count persist locally.
- [x] Static source assertions and JavaScript syntax check passed; browser/device E2E remains NOT_RUN.

## Static verification
- [x] Inline JavaScript parses successfully with V8 `new Function` syntax check.
- [x] Three primary screen roots and key workflow elements present.
- [x] Mobile breakpoint rules present.
- [ ] Full browser interaction / visual regression test (not available in this execution environment).
- [ ] Print dialog acceptance test.
- [ ] Accessibility keyboard / screen-reader acceptance.
- [ ] Replace emoji placeholders with approved food photography.
- [ ] Validate all finance and tax semantics against the production policy before using real figures.

## Known limitations
- Data is synthetic and resets on page reload.
- This is not connected to TAVORA backend, database, inventory ledger, POS, payment provider, or native app.
- Financial values and recipe costs are illustrative, not authoritative financial statements or tax calculations.
- No browser-based end-to-end test has been run in this environment.

## Deployment blocker
Vercel previously returned `Deployment rate limited — retry in 24 hours` for the showcase project and existing web preview project. The deployment status must be rechecked before a public demo URL is claimed. Do not merge this preview PR or change production settings to work around the quota.
