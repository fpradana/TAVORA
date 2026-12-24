# EA118 QA evidence
- Node v22.16.0 Linux: full regression 1,093/1,093 PASS (147 critical + 4 media + 942 extended); see summary.json and TAP.
- Final focused 5/5 PASS after strengthening the existing transaction test with finance-report and real offline-grant assertions. No production-code changes after full regression. Focused counts are not added to full suite total.
- Chromium HTTP bridge: two scenarios PASS (browser.log); actual local backend with injected browser assets, not direct network or physical device testing.
- The second payment (Rp28,875) includes service Rp1,250 and tax Rp2,625; historical receipt unchanged, valuation Rp36,000, trial balance and balance sheet differences zero. Active offline grant blocks another change.
- No independent UAT, Windows physical, Android, iOS, physical printer or phone LAN verification. No production readiness claim.
