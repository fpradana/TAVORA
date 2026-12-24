# EA41–46 — Workspace refinement batch (local pilot)

Baseline: EA40 Closed Pilot, extracted into a new directory. Scope is targeted workflow and visual refinement, not a full redesign.

- EA41: visual audit of EA40 catalog, cashier tablet, mobile customer menu. Identified image coverage blind spot, no SKU search, receipt browsing and keyboard focus issues.
- EA42: back-office catalog now displays assigned image coverage, supports combined media/category/status/name filters, keeps gallery and table/CSV selection aligned. Coverage indicates assigned asset keys, not independent verification of media bytes.
- EA43: cashier/ waiter menu search now accepts names and SKU, product cards show SKU; receipt list supports local search by table/reference, sort by nominal and reset. Filters only loaded authorized records, no API scope change.
- EA44: customer menu reset button, live result count and focus restoration after category redraw; restrained category colors, card and status refinements. No order payload or session contract changes.
- EA45: cross-workspace browser regression (injected Chromium rendering with HTTP bridge), responsive checks and Node suites; see docs/qa_ea46.
- EA46: single consolidated source snapshot with SHA-256 manifest, no new paid service or runtime dependencies. This is not production certification or an APK. Windows/physical LAN/Android/iOS/printer gates remain open.

## Acceptance checks on tester host
1. Catalog: choose missing images; compare gallery, table and CSV; reset restores all rows. Test combined category/status/search/price.
2. POS: search SKU NSG01 and confirm Nasi Goreng; reset, select product and verify order subtotal. Receipt search by reference; sort high/low and reset; empty results are readable.
3. Customer: keyboard Tab to category and Enter; focus stays on selected category. Reset clears search/category/sort. Test 320, 390 and 1024 px, cart and order status.
4. Run prior EA40 tester matrix and record actual Windows and device outcomes.
