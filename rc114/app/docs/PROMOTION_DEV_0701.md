# DEV 0.70.1 — Promotion & Loyalty Completion (PARTIAL)

Synthetic loopback-only profile. Node >=22.13 <23. No dependencies needed for lab. Start `RUN_PROMOTION_LAB.cmd`, then `RUN_PROMOTION_DEMO.cmd` in another terminal; port 4308. Open `/owner/vouchers` and use owner credentials from `demo-data/promotion-lab/LOCAL_CREDENTIALS.json`. Never share credentials. Do not run another lab on that port. Fresh profile only; old growth data is not migrated.

## API
Prefix `/api/v1`. All endpoints require an authenticated session. Outlet derived from session, not body.
- GET `/promotion/:tenant/vouchers`: owner/manager non-device, first 200 rows, truncation flag.
- POST `/promotion/:tenant/create`: owner/manager; `commandId, code, kind, value, minimum, startsMs, endsMs, limit, memberOnly, oncePerMember`. Uppercase code 3–32 characters, FIXED (integer IDR) or PERCENT_BPS (1–9999), positive minimum, start inclusive/end exclusive UTC epoch milliseconds, limit 1–100000. Once-per-member requires memberOnly. Rules immutable; disable is permanent; no reuse of code.
- POST `/promotion/:tenant/disable`: `commandId, code`.
- POST `/shared/:tenant/quote`: cashier enrolled device, `orderId, epoch, version, voucherCode`, optional `memberId`. Requires OPEN order with all tickets SERVED. Quote not a reservation. Result `{totals,voucher}`. No mutation.
- POST `/shared/:tenant/settle`: existing cash settlement inputs plus optional `memberId`; voucher path requires `voucherCode` and `expectedTotal`. No client discount value, no stacking, no 100% discount. Uses historical catalog to verify original totals, computes rule at payment time, rounds percentage half-up via BigInt, recalculates service then exclusive tax on net. Reject changed quote or depleted/expired/disabled voucher; user must requote. Journal, settlement, voucher use, loyalty and order/table release in one transaction. Exact committed retry returns prior result before current rule checks. No points redeemed; points earned floor(net/10000).

## UI
`/owner/vouchers`, `/owner/vouchers/new`, `/owner/vouchers/:code`, `/owner/vouchers/:code/disable`. List loaded rows, immutable rule publication and permanent disable. Date controls operate in UTC at midnight (07:00 WIB), API also accepts bounded epoch milliseconds. Percentage form uses basis points (100 = 1%). Detail uses loaded list and therefore capped at 200. No cashier UI; quote/settlement are API only. No voucher secret or authentication role: code is a promotion identifier, not proof of customer identity.

## Evidence
659/659 backend (645 regression + 14 actual HTTP tests), 66/66 injected DOM (59 regression + 7). Core strict tsc and 48 source syntax/import checks pass. Live HTTP demo twice, byte-identical output; Rp70,000 subtotal, Rp10,000 discount, Rp3,000 service, Rp6,300 tax, Rp69,300 paid, Rp30,700 change, 6 points, one redemption, balanced journal. Legacy stress 10,000 cash sales unchanged. DOM uses mocked fetch/storage/navigation; no live browser end-to-end. See QA.log, PROMOTION_QA.log, PROMOTION_DEMO.log, OWNER_BROWSER_QA.log, QA_RESULTS.json and screenshots 11–13.

## Remaining
No monetary points redemption, loyalty liability accounting, voucher refund/reversal, promotion targeting beyond membership, editable rule versioning, automatic promotions, combo pricing, stacking, reservation, digital menu, QR ordering, cashier native integration, full reporting, cross-refresh durable UI command recovery or production migration. Service/tax assumptions illustrative. No real data. npm registry EAI_AGAIN; no ADB/SDK, production framework/Postgres or native validation. 186 acceptance tests remain NOT_RUN. Next DEV 0.80 hardware foundation, keeping all backlog open.
