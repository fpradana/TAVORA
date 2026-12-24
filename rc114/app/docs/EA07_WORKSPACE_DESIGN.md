# EA07 — Web workspace overhaul

Scope: EA06 full source, existing local web only. Fooding-informed neutral/coral palette, existing isolated demo food images. No change to financial logic, auth capabilities, routes, persistence or native runtime. Customer EA06 receives only focus and cart styling adjustments. The dashboard reflects returned data rather than invented revenue history. Login fields and device credentials remain required.

- Waiter `/ops/waiter/new`: choose active table visually, search/filter catalog, choose product to populate first blank line (or append up to 30); original fields still support editing, quantity, variant, modifier and submit validation. Images reuse local allowlisted asset URLs; legacy server without customer asset route hides unavailable images. Table tiles represent capacity, not geometric floor plan.
- Cashier `/ops/cashier`: separate request and active bill panels; status-based table overview. Existing accept, add, checkout, split and merge actions retained. No direct product-to-cashier order entry.
- KDS `/ops/kitchen`: separate queued and preparing lanes; station filter and actions retained. Service `/ops/service` ready lane. No timer added.
- Owner: new sticky sidebar and header, grouped navigation, role-scoped dashboard shortcuts, catalog thumbnails, tables/forms/finance/inventory/reporting inherit common styles. No per-screen deep redesign or new chart data.
- Login, beta landing: branded visual treatment; authentication remains unchanged.

## Evidence
- `EA07_CRITICAL_QA.log`: TAP 67 tests, 67 pass, 0 fail; wrapper exit code not captured. Ran before final CSS-only grid correction.
- `EA07_OWNER_QA.log`: summary 109 passed, 0 failed, fixture fetch; not real server or real merchant data.
- `EA07_OPS_QA.log`: 4 completed HTTP bridge scenarios, including visual menu/table controls, inline validation and waiter submit. Wrapper timed out during subsequent cashier acceptance; screenshot confirms rendered request but not successful acceptance. A prior visual check revealed implicit grid placement due to live status sibling; corrected and captured final cashier screenshot. Do not treat as full pass.
- `EA07_KDS_VISUAL_QA.log`: 3/3 fixture DOM assertions including state lanes, station filtering and 390px overflow check. No backend mutations in this test.
- Screenshots in `screenshots_ea07`: ops bridge and owner/KDS fixtures, labeled accordingly. No direct browser network or device acceptance.
- Full regression, Windows, native builds, customer browser regression and physical printer not rerun. Synthetic loopback only. Preserve tester database via existing backup/update instructions.
