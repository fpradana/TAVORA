# EA290 QA results

- Baseline EA284 manifest: 2,721 MATCH.
- Full Node regression: 264/264 critical (65 files), 948/948 extended (51 files), 4/4 media (2 files). Total 1,216/1,216, 118 files; zero fail/skip/todo/cancelled. Seven new tests, included in totals.
- Focused tests: 24/24 prior cold health/offline checks; 33/33 report parser and actual inventory completion tests. Included in total.
- Standalone restaurant health smoke: 794 journals, 627 movements, 627 stock journals, 11 ingredients, 5 allocations, 4 purchase orders, zero transfers and counts in that fixture, main DB hash unchanged. Separate API-generated transfer/count cases covered by automated suite.
- Actual HTTP assets and headers plus six Chromium bridge scenarios passed; desktop/mobile/blocked/empty screenshots included. Direct browser navigation blocked by environment. Browser injects actual app source with adapted module binding and HTTP bridge; this is not full direct-network or CSP execution acceptance. Final CSS changed after full Node run began; all bridge tests and HTTP asset checks repeated on final CSS. No new Android preflight or device/Windows/printer acceptance.
- Independent UAT: 62 NOT_RUN. No production or commercial freeze.
