# EA136 — Local bank book and treasury controls

## Scope and accounting policy

IDR only; synthetic local Web Closed Pilot Candidate. Record externally performed cash deposits and withdrawals, not an online banking service. Each bank account has an immutable nickname and last four digits (do not put a full account number in name/reference/reason). No bank API or credentials. Owner creates up to 50 accounts per outlet, starting at zero. Owner/manager/finance can submit transfers and record statement observations; a different owner/manager approves or rejects transfers. Staff devices and non-finance roles have no access. No bank-to-bank transfer, fees, interest, supplier payment directly from bank, bank opening migration, account closure or editing, or statement import. Approval is a record of an external transfer, not instruction to move funds.

| Event | Debit | Credit |
|---|---|---|
| Deposit | BANK | CASH |
| Withdrawal | CASH | BANK |
| Statement observation | — | — |

Bank master, requests, decisions and observations are stored as immutable finance commands under tenant/outlet scope. The per-account balance is derived from independently approved transfers; each approved request must match the actual journal kind, actor, reference and exact lines. Aggregate BANK balance must match general ledger. The finance report also reconciles net treasury cash including deposits and withdrawals; aggregate bank is included in assets. A missing or tampered bank journal fails closed with `BANK_RECONCILIATION_FAILED`. No schema migration or new dependency required. Querying the full immutable history is intentionally used for correctness; large-scale performance not benchmarked. History display limited to 200 decisions and 200 observations; all history participates in balance/reconciliation. CSV export uses existing visible-table export, not complete bank ledger export. Pending requests are not funds reservations; exact source and destination balances must match at submission AND approval. An unchanged balance after intervening activity is not a full version history lock. A conflicting request must be rejected and resubmitted. References are case-insensitively unique across pending/approved transfers per outlet (rejected references may be reused). Use an external unique reference rather than a sensitive document. Amounts are positive whole IDR up to 1e12; submitted balance values limited to the same range. Closed accounting periods, offline-lane and recovery guards remain enforced by existing finance service.

## Workflow

1. Back Office → Keuangan → Kas & bank → Tambah rekening (owner only).
2. Choose existing bank and direction. Inspect treasury and bank balances; input amount, unique reference and reason. Request alone never posts.
3. Distinct manager or owner opens Review. Compare external evidence. Select approve or reject and write reason. Stale balances require rejection; duplicate reference cannot be resubmitted if pending/approved.
4. Confirm history and Jurnal. Reconciliation page takes current book balance snapshot and manually entered same-time external statement balance. Difference is statement minus book. Saving observation does not change cash, bank, journal, or payment. Differences are investigated manually; there is no statement matching, adjustment or automated reconciliation.
5. Existing cold backup protects command and journal history; restore to a new directory, re-login after revoked sessions. Preserve EA130 code AND pre-upgrade verified data backup. Older versions do not understand BANK journals, so never run EA130 against data after first approved bank transfer.

## API contracts (authenticated back office, tenant/outlet derived from session)

`GET /api/v1/finance/:tenantId/banks` returns accounts, current cash, bank total, cumulative deposit/withdrawal, pending requests, truncated history and observations. POST commands share existing finance command idempotency: same command ID, actor and exact payload replays; changed payload rejected. All commands include `commandId`.

| Operation | Payload beyond commandId | Roles |
|---|---|---|
| bank-create | name, last4 | OWN |
| bank-transfer-request | accountId, direction (DEPOSIT/WITHDRAW), amount, expectedBank, expectedCash, reason, reference | OWN/MGR/FIN |
| bank-transfer-approve | requestId, reason | OWN/MGR distinct from maker |
| bank-transfer-reject | requestId, reason | OWN/MGR distinct from maker |
| bank-reconcile | accountId, expectedBank, statementBalance, reference | OWN/MGR/FIN |

## Acceptance and unresolved gates

Local Node tests verify approval, replay, concurrent conflicts, rollback, insufficient funds, duplicate references, cross-tenant token rejection, report reconciliation, discrepancy non-posting, tampering detection, cold backup and restored sessions. Chromium uses injected assets and HTTP bridge to real synthetic backend, not physical hardware. Android toolchain gate inherited, not rechecked. No actual bank, printer, Windows host, phone LAN, independent UAT or production. EA134 supporting document management remains external textual reference only; upload/storage and financial full trial balance migration deferred.
