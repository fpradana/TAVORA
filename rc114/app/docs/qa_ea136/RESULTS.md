# EA136 QA results

Linux Node v22.16.0 synthetic full regression: 1,104/1,104 PASS (158 critical + 4 media + 942 extended), 98 test files. Four new bank tests are included, not counted twice. `summary.json` and TAP logs contain final complete suite. Initial fixture failed because WAIT requires a device-bound login; unauthorized test uses INV back-office role instead. Failure log retained. Initial full regression passed 1,103/1,103; then final full suite rerun after duplicate-reference guard and cold restore test. The final landing-page and launcher label edits are cosmetic; no financial source changes after final suite began.

Six Chromium checkpoints using injected source and HTTP bridge against actual temporary synthetic database: account form validation, transfer validation and maker restriction, independent approval, statement discrepancy with no ledger mutation, financial report, mobile viewport. Screenshots under visual/. No direct browser network, physical Windows, printer, Android, iOS, phone LAN, actual money or independent UAT.

Four focused tests: exact journal and balance sheet for deposit and withdrawal, idempotency, RBAC and competing approval, rollback and mismatch detection, cold restore and old session rejection. Test first scenario: fund 100,000; deposit 40,000; withdraw 10,000; cash 70,000, bank 30,000, assets 100,000. Statement observation scenario: book 20,000, statement 19,000, difference -1,000, no adjustment. Browser separate scenario: bank book 40,000, statement 39,500, difference -500. All IDR, synthetic only.

Bank master and manual observation implemented. No opening bank cutover, direct bank-funded supplier payment, statement line matching or supporting document upload. No database schema change or paid dependency.
