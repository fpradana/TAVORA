# DEV 0.70 — Customer & Growth (PARTIAL)

## Run
Node 22.13–22.x, no npm dependencies for this lab. Run RUN_GROWTH_LAB.cmd and then RUN_GROWTH_DEMO.cmd in another terminal. Port 4308 is shared with Owner Lab; only run one. Open http://127.0.0.1:4308/owner/members. Credentials are generated in demo-data/growth-lab/LOCAL_CREDENTIALS.json. Never share credentials; use synthetic data only. Existing lab databases are not migrated. Growth profile cannot reopen a non-growth database and vice versa.

## Policy
Opt-in customer code is generated server-side. No name, phone, or email accepted. Staff attests consent. Code is pseudonymous, not a customer login or authorization secret. Scope is per tenant and outlet. Cashier can enroll and lookup by exact code only, no list/history. Owner/manager without device can list, view history, enroll and deactivate. No cross-outlet membership. Inactive members cannot earn; past pseudonymous history is retained. Privacy retention, deletion and consent lifecycle require further design before production.

A served shared order may include optional memberId in its existing settle command. If included, active member and growth profile are mandatory. Existing anonymous settlement shape is unchanged. Settlement and loyalty row are committed in the same transaction, with a unique order reference and immutable sales/command records. Points = floor(net/10000) per order, excluding tax, service and cash tender. One point is not currency; no redemption, expiry or monetary liability modeled. Derived tier BRONZE <30, SILVER 30–99, GOLD >=100. Only Bronze exercised by HTTP fixture; tier thresholds are fixed prototype decisions. No points for legacy local POS or unpaid orders. No refund/reversal yet. Existing payment amount and journal unchanged.

## API
Prefix /api/v1/growth/:tenantId. Bearer sessions, outlet from validated session. GET /members (admin, up to 200); GET /history/:memberId (admin, up to 200 sales); GET /lookup/:memberId (admin/cashier, active code only); POST /enroll {commandId,consent:true}; POST /deactivate {commandId,memberId,version} (admin). Existing POST /api/v1/shared/:tenantId/settle supports optional memberId. Exact replay returns prior result with original actor/device and payload; altered payload rejected. Deactivation is final in this profile.

## UI
/owner/members, /owner/members/new, /owner/members/:id, /owner/members/:id/deactivate. Growth menu visible only on growth profile for owner/manager. Existing generic table CSV export includes loaded pseudonymous member summary; not a production privacy control. No cashier UI yet. Screenshots use mocked DOM fixtures.

## QA
645 Node tests (631 baseline, 14 new), 59 Chromium DOM tests (51 baseline, 8 new). Full log and separate Growth log. Actual HTTP demo twice identical: 1 visit, 7 points on Rp70,000 net, Rp80,850 tender due, Rp19,150 change from Rp100,000, balance sheet difference zero. Native, live browser HTTP, PostgreSQL, production deployment and 186 product acceptance tests remain unverified. npm registry EAI_AGAIN; ADB unavailable.
