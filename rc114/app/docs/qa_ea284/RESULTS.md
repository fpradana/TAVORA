# EA284 QA evidence

Baseline EA278: 2,699 files MATCH. Final application code full Node regression, Linux Node 22.16.0.

| Suite | Files | Pass / Total |
|---|---:|---:|
| Critical | 64 | 260 / 260 |
| Media | 2 | 4 / 4 |
| Extended | 51 | 945 / 945 |
| Total | 117 | 1209 / 1209 |

No failures, skipped, cancelled or todo. Nine new tests (seven critical, two extended) included. Focused 24/24 passed, included in total. Standalone rich restaurant smoke: 794 journal entries, 11 ingredients, 627 stock movements, 627 stock journals, five allocations, zero offline cost events, unchanged main database SHA-256. Offline cost and usage checks additionally tested with actual signed offline sales in extended tests. Separate CLI smoke passed active server refusal/lock preservation and stopped clean profile exit 0/hash preservation. Both smoke exercises not included in total. Reproduce with `node --experimental-strip-types scripts/ea284-rich-health-smoke.mjs` and `node --experimental-strip-types scripts/ea284-health-cli-smoke.mjs`.

Independent UAT: INCOMPLETE, 58 NOT_RUN. Android source staging passed both profiles; missing lockfiles, SDK, ADB, JDK 17 remain blockers; registry probe NOT_RUN on this batch. No new browser, native rendering, Windows device or physical printer acceptance. Health report is CLI only, not new web dashboard. Targeted checks, not comprehensive inventory or accounting audit. Production NO_GO.
