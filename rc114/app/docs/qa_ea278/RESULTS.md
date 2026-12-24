# EA278 QA evidence

Baseline EA272 source: 2681 manifest files MATCH. Full regression on final application code (Node 22.16.0, Linux).

| Suite | Files | Pass / Total |
|---|---:|---:|
| Critical | 63 | 253 / 253 |
| Media | 2 | 4 / 4 |
| Extended | 51 | 943 / 943 |
| Total | 116 | 1200 / 1200 |

No failures, skipped, todo or cancelled tests. Focused 7/7 tests are included in the critical suite. The separate restaurant-demo smoke exercise passed 794 journal entries and preserved the main database SHA-256. Reproduce using `node --experimental-strip-types scripts/ea278-rich-finance-smoke.mjs`. See `rich-demo-smoke.log`. The smoke exercise uses synthetic data and is not included in the total. Cold diagnostics reuse existing reporting checks and validate individual journal entries; not an independent accounting audit or repair tool. The intentional corruption fixtures show SQLite structural integrity may pass despite financial inconsistencies.

UAT template review: INCOMPLETE, 54 NOT_RUN. No new browser or physical device acceptance. Android toolchain was not rechecked this batch; inherited EA272 blockers remain unresolved. Production NO_GO. No new UI health dashboard, new financial module, or independent feature acceptance.
