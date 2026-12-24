# EA142 — Bank cutover and supplier payments

Synthetic local Web Closed Pilot Candidate, IDR only. No bank connectivity, credentials or movement of funds. Keep pre-upgrade backup. Source EA136 is not compatible with new journal kinds OPENING_BANK and BANK_SUPPLIER; rollback by restoring pre-upgrade data, never by opening modified database with old source.

## Cutover

Create bank masters first (owner only, nickname and last four digits); copy their IDs. Existing opening cutover accepts optional `bankCSV` with header `accountId,amount`, up to 50 distinct registered accounts. Trial CSV supports BANK debit; CASH + BANK + INVENTORY = AP + CAPITAL. Values are integer Rupiah. Stock, AP and bank detail totals must reconcile. No bank movement or pending bank request permitted for opening. Preview is read-only, maker/checker distinct, pristine requirement rechecked at posting. All stock, cash, bank and AP postings are atomic. Each opening bank journal credits CAPITAL and debits BANK, with per-account reference linked to approved immutable cutover draft. AP reclassifies capital to liabilities. No fake purchase, sale or transfer.

## Payment

Record externally completed supplier payment through Kas & bank > Bayar supplier. Existing bank request lifecycle supports direction SUPPLIER, invoice ID and expected paid amount. Both source balance and invoice paid amount checked at request and approval; existing strict cash snapshot guard also applies. No fund reservation. A distinct owner/manager approves. Journal Dr AP / Cr BANK and invoice update are in one transaction. Replayed command returns existing result. Same evidence reference cannot be reused while pending or approved. Cash payments still use existing invoice approval route; bank payments are visible in bank history. Bank history and AP/GL totals reconcile in report. Cashflow labels for bank opening and supplier payments are informational, not added to treasury cash net.

## Statement observation

Optional simple CSV `reference,direction,amount`, max 100 rows / 6000 characters, no quoted fields, amount positive integer. CREDIT for bank deposit; DEBIT for withdrawal or supplier payment. Exact reference comparison ignoring case only, scoped to account and approved commands. Duplicate references within input rejected; MATCHED requires amount and direction equality, CONFLICT when reference exists but amount/direction differs, UNMATCHED otherwise. Stores snapshot alongside book balance and entered statement balance; no automatic adjustment, no line clearing or period completeness assertion. Does not match opening balance entries or bank fees, interest or bank-to-bank transfers. Latest five detailed observations shown in UI. Previously stored observations remain unchanged. Up to 200 recent histories shown.

## Outstanding

Full trial balance beyond supported accounts, retained earnings, AR, supporting document upload, bank fees/interest, bank-to-bank transfer, native bank statement formats, as-of period reconciliation, matching book entries missing from statement, physical acceptance, independent UAT and production. No new database schema or paid dependency. Bank records must be backed by evidence outside TAVORA; do not use real financial data in this synthetic pilot.
