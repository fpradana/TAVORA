# EA160 QA evidence (Linux Node v22.16.0, synthetic data)

Initial all-suite run: 170/171 critical, 3/4 media, 942/942 extended. Both failures asserted the literal HTML substring `id="cart-title">Pesananmu` after tabindex was appended to the heading. Corrected by moving tabindex before id; no test assertions relaxed. Original TAP and summary preserved. Reran critical (171/171) and media (4/4), aggregate coverage 1,117/1,117 across runs. Extended not rerun after HTML correction or later presentation-only changes. Later browse-only presentation changes rechecked by four focused Node tests (4/4, already counted in suites) and final customer browser QA. Version marker updates only, no logic change after focused tests.

Chromium via HTTP bridge, actual local synthetic backend, browser asset injection, mocked browser storage/locks in harness, not direct-network, hardware, or actual native acceptance:
- ops-browser.log: 4 checkpoints PASS (cashier text/source filter, reset and polling; mobile width; station filter polling and reset; keyboard route from owner navigation).
- customer-browser-final.log: 17 checkpoints PASS (initial failure/retry, stale cart, menu filtering, original image, quantity keyboard focus, modifier edit, capacity, failed photo, status outage, actual settlement with no duplicate POST and header tracking).
- clean-browser-final.log: 2 checkpoints PASS (empty clean menu, actual name, browse-only, no demo hero; populated menu and placeholder loaded with no order controls). Initial bridge lacked placeholder injection; fixed in final harness. Screenshots in visual/.

No physical Windows, printer, phone LAN, Android/iOS, production, independent UAT or full performance benchmark. Station disappearance implemented but browser tests only exercised persistence during real polling, not an empty-station transition. No full product feature parity or design freeze. See EA160_RELEASE_GATES.csv.
