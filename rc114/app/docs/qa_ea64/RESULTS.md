# EA64 QA — Linux execution

- EA58 baseline registry (80 files): 103 critical + 4 media + 942 extended = 1,049/1,049 PASS; no failures/skips. Includes EA58 package tests. See copied suite summary and TAP logs.
- New EA64 package integrity: 4/4 PASS, executed separately and added to future registry. Total distinct Node tests: 1,053.
- Final Chromium HTTP-bridge run: nine workflow scenarios PASS plus checkout contrast 11.49:1. Includes actual backend-derived selected-day average; keyboard navigation and day bounds; persisted table density across navigation; 14/30-day analytics, CSV, sorting and mobile width; stock filters; kitchen and receipt polling; cashier sort, empty result, zero filtered total, reset and active polling; invalid tender disabled and exact tender enabled. No new settlement submitted by this browser run. See workflow-browser.log and visual screenshots.
- Last CSS-only change hides density on pages without tables; browser rerun covers final CSS. Full Node regression ran against the same JS changes, with new integrity tests run separately. No direct browser navigation or physical-device acceptance. Customer Menu source unchanged from EA58; customer browser suite not repeated.
- Windows, real LAN phone, Android APK, iOS, printer, production, real payments remain unverified. No paid dependency added.
