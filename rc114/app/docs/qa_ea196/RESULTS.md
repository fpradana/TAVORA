# EA196 QA

Node 22.16.0 Linux: full regression 171 critical + 4 media + 942 extended = 1117/1117 PASS. See summary.json and TAP logs. The full run began before the final responsive approval grid and page-size position adjustments, and before launcher version labels were aligned. Final critical rerun recorded separately. No new Node test files.

Chromium via injected assets and HTTP bridge to actual temporary synthetic backend: seven PASS checkpoints in browser-final.log; no page errors. Test file tests/ea196-workqueue-browser-qa.py. Journal 200 loaded entries, 25 visible on selected page, exports full loaded set before and after paging; empty page clamp and reset; stock header sort continuity; catalog token search and local view preference; own approval has no review link; independent reviewer can navigate to correct review, mobile root does not overflow; simulated treasury fetch failure remains visible. Initial failure in mobile width fixed by constraining grid min-width; conditional DOM append corrected to avoid literal null text. Page-size selection moved above table. Initial failure retained.

No sign-off mutation newly tested in browser; inherited Node regression covers ledger/approval rules. No new benchmark, direct document navigation, native toolchain, physical Windows/phone/printer or independent UAT acceptance. Targeted improvement only; not design freeze.

Final critical rerun: 171/171 PASS (summary-critical-final.json, critical-final.tap), after all source changes. Extended and media not repeated after final targeted corrections.
