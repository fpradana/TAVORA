# EA40 — Closed local pilot guide

Use the newest ZIP as a single consolidated source artifact. This is a **synthetic pilot**, not production-ready. The tester matrix is initially NOT_RUN; developer automated evidence does not prefill tester acceptance. Read `MULAI_EA40.txt` before starting.

## Roles and scope
- Host/owner: launch from clean extraction, use a separate synthetic data directory, backup before upgrade. Back Office manages menu, stock, reports and approvals.
- Customer: browse, sort, customize, submit order, check status; optional private Wi-Fi pilot. No card/QRIS or actual payments.
- Waiter/CASH/KIT: open independent role tabs; use quick login in restaurant demo only, or local credential files as appropriate. Do not expose these files.
- Android profiles are separate and not built. Windows and phone acceptance must be performed on actual devices.

## Acceptance procedure
Execute each row of `EA40_TESTER_MATRIX.csv`; write PASS/FAIL/BLOCKED, actual behavior and browser/OS. All amounts are from the visible current bill; the seeded restaurant demo has historical transactions and open orders, so fixed numbers from a clean baseline are not universal. Choose a free table, use a unique test run, and compare totals and inventory before/after. Do not submit a replacement transaction if outcome is uncertain.

Severity: P0 duplicate/lost payment, incorrect ledger, unauthorized access, data loss; stop mutation tests. P1 blocked main workflow, P2 usability, P3 enhancement. Attach only sanitized screenshots, no credentials, session cookies, QR access code, raw DB, full local path or raw logs. Do not use internet exposure or public Wi-Fi. Pilot is cash simulation only. Restore is a separate destructive test on disposable data; it revokes LAN sessions.

## Release decision
Node, browser bridge, real browser navigation, Windows, phone LAN, APK, physical printer, and production/security are separate gates. A local pilot candidate can be shared to trusted testers with synthetic data only. No production GO is given. See `qa_ea40` for actual authoring-host evidence and `EA38_ANDROID_READINESS.md` for Android blockers.
