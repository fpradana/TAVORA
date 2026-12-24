# EA142 QA results

Linux Node 22.16.0 full synthetic Node regression: 1,108/1,108 PASS (162 critical + 4 media + 942 extended). 99 test files. Four new tests included in critical, not counted twice. Seven inherited targeted tests passed before adding statement matching. Full suite includes new exact matching test. Cosmetic launcher, landing page and translated error labels updated after full suite started; no backend logic changes. Browser recheck after final label edit logged below.

Four focused cases: two-account bank opening and whole-batch rollback on second bank entry; invalid bank detail (duplicates, mismatch, foreign/unknown account, wrong side, null); supplier payment with independent approval, stale invoice conflict, overpayment and rollback on invoice update; exact statement matching including scoped mismatch, duplicate and malformed input, without journal mutation.

Backend scenario: opening cash 60,000, bank 50,000, inventory 40,000, AP 30,000, capital 120,000. Bank supplier payment 12,000 reduces bank to 38,000 and AP to 18,000, with cash unchanged. Assets 138,000, balance difference zero.

Seven Chromium checkpoints using HTTP bridge with actual synthetic backend and injected browser assets: read-only bank opening preview, independent approval, bank invoice payment validation and submission, payment approval, statement matching, financial report, mobile viewport. No direct browser network or physical device. Screenshots in visual/. No Windows/printer/phone LAN/native APK/iOS/UAT verification. No real money or production data.

Limitations: no full-period bank matching, bank statement native formats or evidence file upload. See release gates.
