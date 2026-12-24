# EA166 targeted usability changes

No financial, database, endpoint, native, or dependency changes. Source review is targeted, not a full commercial design audit.

- Checkout: bill correction history and supervisor controls remain within the bill rather than pushing payment into an unexpected column. On desktop bill and payment start together. Amount due stays in sync with the existing quote/reset logic. Optional member/voucher disclosure keeps the validation status outside, and collapsing it does not allow an unverified payment. Receipt, settlement, retry journal and authorization remain unchanged.
- Visual ordering: active table areas can be filtered without clearing selected table or altering eligibility. Repeated simple items (no active variant and no modifier group) increment an existing valid line up to 99. Configurable items remain separate; a new line is created when no eligible repeat exists. Existing 30-line cap remains. Images request asynchronous decoding; performance improvement not benchmarked.
- Kitchen/service: count tickets 15 minutes or older using server time. Counts are based on returned active tickets, not a full backlog if truncated. No new requests or mutation. Station polling unchanged.
- Motion: gentle entrance for initial headings and transaction surfaces only, respects reduced-motion. No route exit animation or cross-document transition implemented. Live list polling is not animated.
- Rollback: stop server, take verified cold backup, extract to a new folder. Use pre-upgrade snapshot if reverting. Synthetic pilot only.
