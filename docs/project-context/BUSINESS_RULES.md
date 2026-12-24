# Critical business rules

Always follow existing domain contracts in `rc114/app/`; ask the owner before changing any business or financial rule.

## Money, ledger & immutability
- **Exact integer IDR:** Use exact integer amounts; avoid floating-point money calculations.
- **Atomic & idempotent mutations:** Distinguish `submitted`, `committed`, and `acknowledged`. Command IDs replay with exact actor + request-fingerprint binding; mismatched replays reject with conflict. No duplicate settlements, negative remaining due, silent loss, or silent overwrite.
- **Append-only audit & corrections:** Never delete history or edit posted journals to fix errors. Use explicit reversal/correction/void/refund records with reason codes and actor provenance.
- **Journal read integrity (`RC44`):** Six finance read paths validate balanced/period integrity and return HTTP `409` on corrupted period records. Never downgrade populated databases or bypass triggers.

## POS, shifts & treasury controls
- **Cashier/shift lifecycle:** Strict shared shift requires open shift before cash settlement, closing count/variance recording, and **maker-checker** final handover between distinct actors.
- **Drawer & refund controls:** Cash-in/out, active drawer refunds, post-remittance treasury refunds, direct operating expenses, and outlet cash transfers enforce balance/float guards, immutable command-backed reservations, and independent supervisor/finance approval (no self-approval).
- **Split/merge/void/hold:** Split/merge conserve exact item/amount totals; partial void requires supervisor role, version guard, and kitchen-state checks; offline named hold/recall never mutates stock or ledger and blocks shift close while unresolved.
- **Opening balances & bank treasury:** Cutover balances and bank reconciliation observations never auto-post journal adjustments; pending bank transfers do not reserve funds; real bank/PSP integrations remain absent.

## Business date & cutover (`RC31–RC48`)
- Supported outlet timezones: `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), `Asia/Jayapura` (WIT). Default cutoff policy (`businessDatePolicy`) is **opt-in on empty outlets only** before any operational activity and becomes locked/immutable once activated.
- Preserve UTC timestamps alongside derived business dates and posting periods. Historical populated-outlet migration is **read-only assessment only** (`rc48-cutover-review.mjs`); never relabel closed months automatically.

## Reservations, production & delivery
- **Reservations (`RC54`/`RC78`):** Atomic half-open interval overlap check on assigned tables with strict no-override policy; reservations hold seating coordination without mutating bills, stock, or ledgers; audit logs exclude guest contact details.
- **Production (`RC60`/`RC84`/`RC90`):** Atomic raw-material consumption, yield/waste/variance tracking, moving-average costing. Paid-expense overhead allocation enforces remaining capacity recomputed inside the posting transaction against open-period eligible treasury expenses.
- **Delivery simulator (`RC66`/`RC72`):** Off by default, requires explicit per-outlet enablement and env-only HMAC key (`TAVORA_DELIVERY_SIM_SECRET`). Strict base-catalog total match; `APPROVED` is review only. Cashier must explicitly admit orders into POS; linked delivery orders block add/move/partial-void/merge/member-voucher mutations server-side.

## Security, tenancy & offline fail-closed rules
- **Authoritative RBAC & isolation:** Every API/DB operation enforces tenant, outlet, role, and device boundaries server-side (and PostgreSQL RLS where applicable). Operator APIs are CLI-only (`sec-fetch-site` rejected). No credentials or raw databases in exports/Git.
- **Offline lanes & leases:** Dedicated offline cash lane operates only with explicit grant, frozen recipe/catalog version, optional stock allocation, bounded limits, and signed PIN lease. Rejected-paid evidence stays immutable/pending until explicit reconciliation — never forced ACK or silent discard. Revoked devices/seals/retired grants fail closed. Restore revokes active sessions and requires re-login.
- **Data safety:** Synthetic data only in QA. Never auto-delete locks (`RUNNING.lock`), `.next` metadata, or operational databases; preserve evidence and restore only to new empty directories.
