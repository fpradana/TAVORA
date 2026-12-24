# EA212 QA evidence

- Full Node suite: 1,125/1,125 (179 critical, 942 extended, 4 media). Started before final journal recovery integration. Final critical rerun after that integration: 179/179. Extended and media not rerun after integration. No new Node tests.
- Chromium via actual synthetic backend HTTP bridge: 8/8 checkpoints, see browser.log. Initial run failed on retry because the custom journal page was not migrated to the shared recovery path. Shared read workspace then integrated into journal and test passed. See browser-initial.log. No direct browser networking, physical hardware, or independent UAT acceptance.
- Actual journal loaded 200 entries; default 25, full loaded export 200, identical CSV across pagination. Reset, stock sorting, catalog preferences, approval filtering, mobile, treasury fetch failure and journal retry/focus checked.
- Comparative isolated synthetic 2,000-row DOM benchmark (12 post-warmup interaction samples, 25 displayed rows on both sides for search/sort): EA206 initial build 39.1 ms (2,000 displayed), search median 3.85 ms, sorting median 3.80 ms. EA212 initial build 13.1 ms (25 displayed), search median 1.45 ms, sorting median 1.35 ms. Identical final row text and counts asserted. Not network/paint/device or production benchmark.
- All 44 independent UAT cases remain NOT_RUN. Android readiness not rechecked; no APK. No design freeze.
