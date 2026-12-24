# RC43–RC48 — Cutover assessment and finance read integrity

## Scope and implementation
- RC43: review historical migration policy and retain the no-rewrite rule. New read-only cutover tool checks a verified unified snapshot, current policy and per-entry journal integrity; reports exact debit and credit movements by original/proposed period and account; detects closed periods and existing activity. It verifies snapshot hashes before and after. No migration command or policy approval is supplied.
- RC44: add existing journal integrity validation to the journal list, settlement list and 7/14/30-day sales trends. The cumulative report retains the same check. A balanced but incorrect journal period is rejected on all six read paths with HTTP 409. This does not certify every finance endpoint or replace reconciliation.
- RC45: display cutoff in HH:mm plus minutes and clarify the before-cutoff rule and locked historical policy on the owner configuration page. Actual browser rendering remains a separate gate.
- RC46: tests verify a disposable corrupted fixture and a verified backup with existing seed receipts and funding. Four journals with gross debit and credit of IDR 131,000 each would move from November to December, including the closed month. Cash delta is exactly IDR -1,000/+1,000; backup remains unchanged. Invalid proposal and tampered snapshot are rejected. Test fixture drops a trigger only inside disposable data, never in application code.
- RC47: retain the original 11-case review and record eight unapproved deferral proposals. Business-date implementation is restricted to an empty outlet; reservation, production batch and delivery gaps are not fixed here. Recipe and kitchen evidence remains partial.
- RC48: package, new source manifest, targeted/full regression launcher and date-policy browser runner. Older manifests and results remain historical only.

## Cutover policy (proposed, not approved)
1. Preserve timestamp, amounts, original period, close records and immutable journal. Do not reopen or relabel a closed month automatically.
2. Run `node qa/rc48-cutover-review.mjs <verified-snapshot> Asia/Jakarta 240` on a cold verified backup. Review each outlet's blockers and account-period deltas. A zero delta is not permission to activate on an existing populated outlet.
3. Amounts are exact integer strings, representing gross debit and credit separately; they are not profit/revenue or the actual journal adjustment.
4. Any real migration requires signed accounting scope, effective-date semantics for historical and future records, recovery rehearsal and approval of resulting reports. Existing activity still blocks activation. Never downgrade activated profiles.
5. Bank statement calendar and offline recognition remain unchanged. No real-money or production deployment.

## Remaining release gates
Windows Node 26 full regression on RC48 and direct browser validation (including historical browser suites adapted for the current baseline), accounting approval, populated-outlet migration strategy if needed, independent UAT 0/66, formal acceptance 0/186, and any hardware/native/external scopes. Commercial HOLD. No deferrals or acceptance results are auto-approved. The browser runner included here covers three focused date-policy checks only. Hashes are byte-integrity checks, not signatures.
