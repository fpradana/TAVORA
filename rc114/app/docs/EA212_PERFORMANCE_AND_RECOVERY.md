# EA212 — Loaded-data performance and recovery

## Scope
EA206 is the baseline. No API, schema, settlement, permissions, or financial algorithms change. The audit is targeted at the shared Back Office table component and journal loading, not all screens. Existing native, hardware, design freeze and independent UAT gates remain open. Use the EA206 pilot guide and 44-case UAT matrix; no cases are promoted by automated QA.

## Behavior
- Tables using internal search and more than 25 loaded rows open with 25 rows. Select 50, 100 or all loaded rows as needed. Reset returns to the default page size, clears query/status/period and sort. External stock/catalog tables keep their existing filter behavior and all-row rendering. CSV always exports all filtered loaded rows, with existing CSV formula protection. API result limits are unchanged; this is not server-side pagination.
- Search uses lazy normalized JSON per loaded row, invalidated on external row replacement. Sorting computes each key once per draw and reuses an Indonesian collator. Numeric sort and invalid-value placement are unchanged. This trades limited memory for reduced repeated string and DOM calculations.
- Shared list and journal load failures use the same recovery UI. Retry issues the same read operation only; it does not retry commands or settlements. Focus returns to retry on failure and search after success. Other custom workspaces are not migrated.
- Table toolbar uses an explicit loaded-data label, bordered controls and responsive pagination. Other design surfaces are unchanged.

## Benchmark
`python tests/ea212-table-benchmark.py PATH_TO_EA206_APP_JS` compares actual table function bodies on 2,000 synthetic rows, same Chromium process and 25 rows selected for the interaction comparison. Twelve measured search/sort cycles after warm-up. Initial build includes each release's own default (2,000 versus 25 rendered rows). The benchmark asserts identical final rows and counts. It measures synchronous handler + DOM construction only, excludes network, layout/paint, device performance and real 2,000-row API data. One run is indicative, not a service-level guarantee. Raw evidence in `docs/qa_ea212/table-benchmark.json`.

## Upgrade
Extract separately, run VERIFY_TAVORA.cmd and CHECK_TAVORA.cmd, then START_TAVORA.cmd. Preserve EA206 and verified pre-upgrade snapshot; use disposable synthetic data. Physical Windows, LAN phone, printer, Android/iOS, independent UAT and production acceptance are not verified. No paid dependency added.
