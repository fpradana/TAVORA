# EA178 results
Full Node regression on final application source: 171 critical + 4 media + 942 extended = 1117/1117 pass. See summary.json and TAP output. No added Node tests; new browser scripts.

Chromium via HTTP bridge to actual temporary synthetic beta server (not direct navigation):
- bank-dashboard-browser.log: 9 PASS lines; real transfer and balances 60,000 cash + 40,000 bank, dashboard coverage, required-field summary/focus and mobile width.
- dashboard-browser.log: 4 PASS lines; rich demo 7 and 30 day chart, metric switching, injected 503 on 14 day chart and successful retry, mobile width.
- customer-browser.log: 18 PASS lines; initial failure/retry, normalized search, stable category focus, stale cart, view/sort, image fallback, keyboard, actual settlement and no duplicate POST. All assertions passed.

Total 31 browser checkpoints (not 31 separate end-to-end test cases). Synthetic data only. Some full-page customer screenshots can capture lazy images before they finish loading. No independent UAT, host printer, physical mobile, native build or performance comparison. Direct browser navigation not tested in this batch. No changes to server or financial algorithms.
