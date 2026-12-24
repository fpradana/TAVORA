# EA166 QA evidence (Linux, Node 22.16.0)

Full regression before final optional promo disclosure: critical 171/171, media 4/4, extended 942/942, total 1,117/1,117. No new automated Node tests. Final UI-only disclosure correction: 9/9 focused Node tests (already counted in full suites), checkout Chromium rerun 1/1. Full suites were not repeated after final disclosure and version labels.

Chromium with actual synthetic backend via HTTP bridge, injected CSS/JS and mocked browser storage/locks:
- order-browser.log: 4 PASS (finance values and mobile, focus mode draft retention, actual cashier submit, waiter repeated simple items, 99 cap, configurable item separation, area filtering and selected table retention).
- ops-browser.log: 4 PASS (cashier inbox polling and filters, mobile width, kitchen station filter and age count, Back Office keyboard navigation).
- checkout-final.log: 1 PASS (amount due matches bill, desktop alignment, collapsed promo does not bypass validation, keypad, responsive focus mode, reduced motion and exactly one actual settlement). Checkout tests use a separate synthetic database.
- checkout-inherited-initial.log: older browser script failed on unrelated dashboard assertion expecting three strong elements (inherited markup changed). Original test is unchanged; this release's checkout harness explicitly excludes unrelated dashboard and PO checks, rather than claiming those passed. Order/ops evidence is from before final promo-only change.

No full performance benchmark, actual navigation exit transitions, physical Windows, printer, LAN phone, native Android/iOS, independent UAT or production acceptance. See release gates.
