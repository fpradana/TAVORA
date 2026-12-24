# EA148 — Treasury movement and period reconciliation

Local IDR synthetic pilot. Existing finance command log and journal are used without a database schema change. New journal kinds and account BANK_INTEREST require EA148 or later; rollback only by restoring the pre-upgrade snapshot. Never open modified data with EA142.

## Posting rules

- INTERBANK: one Dr BANK / Cr BANK journal with equal amounts; account-level source and destination IDs recorded in the immutable request and approval command chain. Both balances and cash snapshot rechecked at approval. Source and destination must differ. Cash and total bank unchanged.
- FEE: Dr OPERATING_EXPENSE / Cr BANK. No arbitrary adjustment; only record externally observed administration fees.
- INTEREST: Dr BANK / Cr BANK_INTEREST. No sales, no assumed tax treatment. Report separates bank interest from sales and shows recorded result including interest. No tax-withholding, FX or automated interest calculation.
- Maker and reviewer distinct, evidence reference unique across pending/approved requests. Requests do not reserve funds. Reject stale requests and submit again. No transfer of real money. Journal and immutable command result commit atomically; replay returns prior result.

## Statement periods

Enter inclusive UTC journal posting dates (up to 366 days); current UTC day is an incomplete snapshot. Not a bank value-date reconciliation. Do not include an opening-bank cutover journal within the period: choose the next day or later. The opening balance is derived from previous bank postings including opening-bank journals. Closing balance is derived from postings through period end, as observed at the time of the request. CSV header `reference,direction,amount`, simple unquoted fields, up to 100 lines and 6000 characters, exact references ignoring case, positive integer Rupiah. Direction CREDIT adds to bank, DEBIT subtracts. Statement opening + CSV net must equal closing. The snapshot reports opening/closing differences, matched/conflict/unmatched statement lines, and book movements missing from CSV. Both sides of interbank transfers are separately matched on their respective accounts. A balanced snapshot requires both balances and all listed movements to match; does not attest external statement authenticity or lock a period. Historical observations are immutable and do not change any ledger.

## Outstanding

Evidence uploads, bank-native import formats, date/amount fuzzy matching, clearing or final sign-off, larger statement batches, bank integrations, financial tax handling, physical Windows/printer/phone acceptance, Android and iOS. No real data or production use. No new paid dependencies.
