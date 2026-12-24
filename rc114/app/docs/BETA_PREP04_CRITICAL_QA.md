# BETA 0.1 PREP 04 — Critical QA / web early access candidate

Decision: release a **closed synthetic local web preview candidate** for host testing and feedback. No new business modules. Native APK and actual offline device acceptance remain blocked. Production NO-GO. Runtime package metadata remains 0.90.27.

## Fixed
Beta launcher now acquires the actual listening socket before creating a database or provisioning marker, so EADDRINUSE does not poison a fresh setup. A prebound HTTP server is passed to the existing unified request handler. Shutdown closes the listener before closing active connections. Existing directory and setup-incomplete fail-closed guards remain. No changes to financial logic or schema.

## Current evidence
- QA_BETA_PREP04_LAUNCHER.log: 3/3 Node tests including new occupied-port fresh/existing directory retry.
- QA_BETA_PREP04_CRITICAL.log: 61/61, exit 0. Actual HTTP/SQLite, launcher, ops, shift, handover, refund, expense and approval. Includes the launcher tests, not additive.
- QA_BETA_PREP04_BROWSER.log: 14/14 scenario completion marker, including strict shift and real beta launcher database, UI invalid payment, simulated response loss after actual commit, exact retry, receipt printing emulation, role denial and responsive layout. Chromium injected DOM and HTTP bridge; routing, browser storage, locks and print dialog simulated. Wrapper exit status unavailable; final scenario summary present. This is not direct-network browser E2E. Handover and finance report exercised via actual HTTP API, not owner UI clicks. Screenshots are synthetic.
- No full regression rerun. Previous evidence is historical, not a full release gate pass. No actual Windows execution, physical printing, native build or native device testing; 186 formal product acceptance still unrun. No guarantee that all workflows are usable. Direct browser networking was previously blocked in this environment.

## Candidate distribution
Read MULAI_BETA.txt and BETA_01_TESTER_GUIDE.md; test locally first with synthetic data, then use the same package for a small invited test group after manual smoke passes on Windows. Feedback sheet BETA_FEEDBACK_TEMPLATE.csv; use sanitized reports only. Do not expose on LAN/internet. No real money, no production data. If a critical issue occurs stop mutation testing, preserve local state and report. APK/physical printer verification can proceed independently of local preview feedback.
