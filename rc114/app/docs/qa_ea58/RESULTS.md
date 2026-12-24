# EA58 QA — executed in Linux

- Baseline regression registry (79 files): 99 critical, 4 media, 942 extended = 1,045/1,045 PASS; see TAP logs and summary. This includes four EA52 integrity tests already in the registry.
- EA58 package-integrity tests: 4/4 PASS, executed separately; registered for future runs. Total distinct Node tests exercised: 1,049, zero failures.
- Customer HTTP-bridge Chromium: all assertions passed (14 printed PASS checkpoints); grid/list, session preference write, keyboard category reset, sorting, mixed media, cart edit, capacity, fallback, real synthetic order/status/settlement and no duplicate POST.
- Workflow HTTP-bridge Chromium, final rerun after CSS contrast correction: six scenarios passed plus contrast measurement (11.49:1 for total panel). Dashboard 14/30 day table, CSV and sorting; stock filters and mobile width; kitchen/receipt filters across polling; tender validation and exact cash. No settlement submitted by this specific script. Screenshots from final rerun and customer test.
- Full Node suite was not repeated after final CSS-only contrast correction; focused browser rerun covered it. Browser bridge is not direct-navigation or hardware acceptance. A full WCAG audit is not claimed. Windows, actual phone LAN, Android APK, iOS, printer and production gates remain open.
- No financial or database changes. No paid services.
