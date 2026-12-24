# EA200 release evidence

Node 22.16.0 Linux: all 103 registered Node test files executed. 173 critical + 4 media + 942 extended = **1119/1119 PASS**, no failed, skipped, cancelled or todo tests. Includes two new profile/preflight tests. See summary.json and TAP logs. Application source unchanged after full run; docs and standalone CLI smoke added later.

Chromium: seven repeat checkpoints from EA196 workqueue, injected real application assets and HTTP bridge to temporary synthetic backend, all PASS. See browser.log and visual/. This is not direct navigation or device acceptance. Actual Linux CLI and HTTP: two smoke checkpoints PASS, existing-data quick login disabled and credential login succeeds, safe shutdown, incompatible demo-to-clean preflight blocked without changing marker. See launcher-smoke.log. No Windows CMD execution claimed.

Android read-only inspection: offline/shared profiles BLOCKED on lockfile, SDK and JDK17. Registry NOT_RUN. No APK built and no actual device test. See android-preflight.json.

Requirement review: 67 baseline IDs, 20 targeted updates with related evidence, 47 baseline retained, all formal acceptance NOT_RUN. 186 historical formal cases NOT_RUN. 41 independent pilot scenarios provided with no fabricated results. No complete product audit, design freeze, actual hardware/Windows/phone/printer acceptance, independent UAT, production security approval or real-money use. No new schema, payment logic or paid dependency.
