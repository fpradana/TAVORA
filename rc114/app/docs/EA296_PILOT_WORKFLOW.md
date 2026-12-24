# EA296 — Procurement worklist & release scope

Baseline EA290, 2,747 hashes matched. Synthetic local web pilot candidate only.

## Changes
- EA291: procurement list shows direct Review / Terima barang links only under the same role, maker and status conditions used by the existing detail route. The backend remains authoritative.
- EA292: invoice list validates the API projection (safe integer amounts, paid bounds, outstanding consistency, unique IDs and maximum 200 rows); invalid data fails closed. Summary is of loaded records only, not the AP ledger. Status is derived from posted payments, not pending requests. Existing table search/status filter/sort/export work on loaded data.
- EA293: invoice detail retains the receipt/opening reference, paid and remaining amount; paid invoices have no payment action; candidate receipts are deduplicated and already loaded invoices excluded. Empty candidates show an actionable empty state; server still checks duplicates and net receipt amounts, including returns. No new invoice posting rules or complete invoice lifecycle.
- EA294: explicit synthetic pilot boundary and prioritized operator handoff. Existing health viewer is historical; no live monitoring or automatic adjustment.
- EA295: targeted responsive procurement/invoice QA; see actual results below and docs/qa_ea296. No native UI or new provider integration.
- EA296: consolidation, UAT template, full Node regression. No schema/API contract, settlement or dependency change.

## Stop expanding scope
Target EA300 feature freeze; EA306–312 candidate stabilization after actual UAT. These are planning milestones, not dates or guarantees. First distribution means a closed synthetic web evaluation, not a public/real-money launch. Existing formal baseline (186) and native acceptance remain open; no gate is automatically waived by a version number. Further feature requests go into backlog unless needed for the declared pilot scope.

## Host handoff (Windows; independent execution required)
Extract a fresh ordinary directory. `VERIFY_TAVORA.cmd` must report MATCH. Use Node 22.x >=22.13, then `CHECK_TAVORA.cmd` and `START_TAVORA.cmd`. Do not reuse a database without verified backup and disposable copy. Manual login default; use local synthetic credentials only and do not share credential files. Staff bound to localhost. LAN customer flow only on trusted private network with synthetic data; no WAN port forwarding. Stop normally with Ctrl+C. No native APK or real payment integration; no production data.

## Critical path for independent evaluation
Use the complete EA296 UAT matrix (66 scenarios); prioritized sequence below is an execution order, not a replacement or automatic sign-off.
1. Host install/start/restart and safe upgrade: P01, P02, P10, P17, P23, P24, P42.
2. Customer -> cashier -> kitchen/waiter -> payment -> closing: P04–P09, P35, P36. Check one order/one receipt, correct totals and independent approval.
3. Private phone/LAN and print if included: P11–P15, P43, P51. Keep unsupported features out of any release claim.
4. Back office finance and inventory: P25–P32, P52–P62, P63–P66. Verify purchase/invoice/partial payment lifecycle and cold health snapshot.
5. Restore and negative/security cases: P20–P22, P39–P40, P44–P50; preserve original data. P03/P18/P19/P33/P34/P37/P38 cover commercial usability.
6. Record all remaining applicable scenarios, including P16 native readiness separately, and P41 independent decision. No fabricated PASS. A failed or blocked required workflow prevents that scope being released. Any deferred capability needs explicit scope decision, not a fabricated passing row. All reported PASS still requires human review.

Copy UAT CSV outside the source. `node scripts/ea296-uat-review.mjs <copy.csv>` checks structure only, not authenticity. Never share actual credentials or customer data. Document unresolved P0/P1, evidence, environment, and reviewer; fix and retest before distribution. Independent Windows/phone/physical printer/Android/iOS and direct browser acceptance are not established here.
