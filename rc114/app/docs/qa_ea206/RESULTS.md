# EA206 release evidence

Node 22.16.0 Linux: initial full application regression **1122/1122 PASS** (176 critical, 4 media, 942 extended; 104 files). After adding the separate UAT CSV reviewer and three tests, the full critical suite was repeated: **179/179 PASS**, 52 files. Combined final coverage **1125/1125** across 105 registered files, no failed/skipped/todo/cancelled tests in the passing suites. Extended and media were not repeated after adding the standalone reviewer; core application source unchanged during that addition. Initial targeted failure was caused by updated landing-page guidance omitting the still-supported --manual-login option; guidance restored, version assertion updated, focused repeat 7/7. Logs retained.

Actual Linux launcher smoke: 4/4 checkpoints, manual default, explicit quick demo opt-in, existing-data disables quick login, incompatible flag rejected. Graceful shutdown observed. Node HTTP fixture also verifies mismatched metadata preserves SQLite bytes and removes the process lock; LAN pairing retry, escaping and table preservation. The LAN fixture uses explicit loopback test allowance, not a physical phone or private network device acceptance.

Chromium visual QA: 3/3 checks rendered actual LAN join HTML and CSS fetched from a disposable backend; invalid POST performed by Python HTTP, not browser navigation. Screenshots in visual/. No direct browser LAN navigation claimed.

UAT matrix 44 cases all NOT_RUN, including P42–44. Structural reviewer tested with synthetic submissions (not acceptance results). No output notes, credentials or evidence contents; reviewer cannot verify truthfulness or signatures. Baseline register remains EA200 targeted delta review, not comprehensive product-wide audit; 186 baseline cases remain NOT_RUN.

No new dependencies, API financial logic, schema changes or production approval. Android not rechecked this batch; previous EA200 blockers remain unresolved. Windows physical, Android/iOS, printer, actual phone LAN, independent UAT, full visual audit and design freeze remain open.
