# EA124 QA results
- Node v22.16.0 Linux: full regression 1,097/1,097 PASS (151 critical, 4 media, 942 extended), see summary.json and TAP files.
- Four new financial cutover tests are included in critical, not added twice. Tests verify invalid data and authorization, read-only preview, self-approval rejection, rollback after stock and before cash journal, replay, terminal rejection, competing activity, cash-only posting, and reconciliation after later funding.
- Chromium HTTP bridge: 4/4 scenarios PASS (browser.log). Real synthetic backend with injected browser assets, not direct network/device tests. Preview, maker submission, checker approval, report verified.
- Test values: treasury Rp60,000, inventory Rp40,000 (2,000 g), paid-in capital Rp100,000, zero balance differences; new funding Rp5,000 separately reconciles to treasury Rp65,000. No revenue or expense created by cutover.
- After package docs and launch label change, focused launch and cutover regression rerun: see final-focused.tap. No other production changes after full suite.
- No full migration, production certification, independent UAT, physical Windows/printer/phone LAN/native verification. Android toolchain not rechecked.
