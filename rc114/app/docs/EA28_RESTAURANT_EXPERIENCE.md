# EA28 — Richer Restaurant Experience
Baseline: EA27. Scope: additive isolated synthetic restaurant profile and focused UI refinements. No schema or financial transaction engine changes.

- Profile --restaurant-demo creates a separate beta-restaurant-demo directory. Existing demo modes and directories remain unchanged. Requires premium/live setup. First provisioning only; restart does not reseed. A simulated operator renewal extends the 14-day trial via the existing API before historical transactions are seeded. No real subscription charge or bypass. The demo subscription still expires normally.
- 14 active items (8 existing artwork assets, 6 placeholders), including Nasi Ayam, Mie Telur, Kopi Hitam and Pisang Susu. All have valid synthetic recipes and stock, all 14 sold in the 28-day history. 136 paid orders, Rp12,282,270 gross before refund, Rp12,062,270 treasury after simulated refund/expenses, zero balance sheet difference. Live service states preserved.
- Customer: combine price/name sorting with search/category; reset returns default sort. Existing cart and adaptive media unchanged.
- Dashboard: compare the last seven days to the preceding seven days within 14/30-day selection. Includes current partial day, gross shared payments before refunds, percentage change only if prior gross is nonzero. Existing nominal/count toggle retained. 30-day chart horizontal scroll more compact.
- Ops: filtered catalog result count, trimmed search, actionable empty state with reset. Existing order controls unchanged.

## Actual QA
- QA_EA28_CRITICAL_FINAL.log: 74/74 Node tests (includes new restaurant profile), exit 0. Earlier attempt of new profile failed due to trial expiry; fixed by simulated renewal; tested again.
- QA_EA28_ANALYTICS_BROWSER.log: 6/6; QA_EA28_CUSTOMER_BROWSER.log: 4/4; QA_EA28_ORDER_BROWSER.log: 5/5, all exit 0. Chromium using injected assets and HTTP bridge to real SQLite backend, simulated routing/storage. Customer screenshot uses one uploaded synthetic photo, not part of seeded profile.
- Not tested: full regression, direct-network browser/Windows, Android, printer, Rembg inference, exhaustive UX audit. Image Studio unchanged. No new food images generated. Existing runtime metadata retained.
