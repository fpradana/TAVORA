# EA118 — Versioned charges and historical transaction protection
Synthetic local web pilot. Upgrade using a verified cold backup, extract into a new source directory, and keep prior database/source. No new database table or paid dependency.

## EA113 — Rate configuration
Back Office > Profil outlet > Tarif pajak & service charge. Owner can enter a percentage (0–100, max two decimals, comma or period) and a reason. Manager can read, cashier/waiter cannot publish. The example uses a Rp100,000 subtotal, service on net, tax on net plus service, with the existing integer-rupiah half-up algorithm. Rates shown are synthetic examples, not a recommendation or certification of tax treatment. This is one exclusive rate per catalog, not multiple tax groups, inclusive taxation, or fiscal reporting.

The new admin API reads version, rates, three active-operation blocker counts, and up to 50 recent catalog versions. POST requires commandId, expectedVersion, serviceBps, taxBps and reason. Rate change is an atomic catalog publication and admin audit/command record. Replay returns previous result; different payload with same command ID conflicts. The unified catalog service rejects attempts to change existing catalog rates through the generic PUT. Older standalone lab services retain previous behavior. Initial catalog creation remains governed by its existing contract.

## EA114–115 — Compatibility and safety
Reject changes while there are open shared orders, uncancelled/unaccepted waiter requests, or nonretired offline grants for this outlet. The three checks run in the same authorized transaction as publication; UI shows counts. Old quotes remain stale, and historic settlements/receipts keep their original versions. Recipe compatibility is distinct from order compatibility: consecutive genuine media/rate-only changes do not invalidate the physical recipe for shared kitchen tickets. Structural edits, no-op revisions and history gaps remain blocked. Native frozen-recipe grants still require recipes explicitly matching the latest catalog version; review/resave before granting a new lane. No change to native client or payment formulas.

## EA116 — Migration gap audit (not implementation)
Capital-funded opening stock from EA112 remains the only dedicated opening-stock posting. Treasury funding is an existing separate workflow, not a full opening balance import. Supplier debts, existing cash/bank balances, retained earnings, accounts receivable and full trial balance require a dedicated cutover design, source evidence, per-account reconciliation, approval and atomic posting. Do not use fake PO/sale to create historical balances. Other outlet settings (timezone, cutoff, operating mode, stock policy) remain read-only; no new policy writes.

## EA117 — Regression
Two actual synthetic sales of Rp25,000 base price, before and after publication: first Rp25,000; second service Rp1,250 + tax Rp2,625 = Rp28,875. Old receipt remains byte-equivalent as JSON data; stock valuation moves from Rp40,000 through Rp38,000 to Rp36,000; tax/service payable and trial balance reconcile. Tests reject self-service write by cashier/manager, invalid rate, duplicate/conflicting commands, stale versions, no-op, generic PUT bypass, active requests/open bills and active offline grant. Chromium bridge checks decimal entry, validation, preview, publication, refresh and mobile rendering. See qa_ea118/RESULTS.md.

## EA118 — Pilot consolidation
Run VERIFY_TAVORA.cmd, START_TAVORA.cmd. To test rate edits without demo backlog, use a new clean profile. Production, Windows/physical LAN, printer, Android and iOS acceptance gates remain open. No independent UAT, tax certification, or production security certification.
