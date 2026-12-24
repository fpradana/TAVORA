# EA172 QA — synthetic Linux/Chromium, Node 22.16.0

Full Node suites: 171 critical, 4 media, 942 extended, 1117/1117 PASS. No new Node tests. Full suites before final launcher text update and browser-only benchmark script; app behavior unchanged afterward. Launcher syntax check passed.

Browser (actual synthetic backend through HTTP bridge with injected assets and mocked storage/locks): 7/7 Operations/Back Office checkpoints, 4/4 ordering checkpoints, 1/1 checkout checkpoint. The repeated Operations run is not double-counted. Actual one settlement and order submission exercised. Mobile keyboard scroll and sorting reset passed. CSS navigation rule parsed and reduced-motion disabled heading animation. Direct document navigation attempt blocked by browser policy (see direct-navigation-blocked.log); no claim of real cross-document transitions.

Timing: 12 samples, 200 journal rows, median 21.6 ms, max 27.6 ms, synchronous event handler and DOM rebuild only. No baseline, network, rendering, or full navigation measurement. Raw timing JSON included.

No physical Windows, LAN phone, printer, native Android/iOS or independent UAT. No production readiness or full commercial design freeze. No schema/API/dependency/financial changes. Synthetic pilot only.
