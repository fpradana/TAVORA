# RC78 — Reservation seating and production recipe integration

## Reservation/POS policy
- An assigned BOOKED reservation holds a table from 30 minutes before scheduled arrival until the scheduled end. ARRIVED holds it until explicitly completed, including beyond the booking end.
- Cashier `GET /api/v1/shared/:tenant/orders` additionally returns scoped `reservationHolds` (ID, table ID, party, status, interval; no guest name or contact). A standalone integration lab without reservation tables preserves its original response shape (no reservationHolds property).
- Waiter check-in rejects an existing OPEN order, another ARRIVED reservation or any pending uncancelled request for the table. It does not generate a POS order. The staff must confirm the actual guest and resolve pending requests first.
- `POST /api/v1/shared/:tenant/accept` accepts optional `reservationId` only for an ARRIVED reservation on that table, cashier role and matching guest count. The order snapshot persists the ID. A booking hold without ARRIVED confirmation blocks ordinary acceptance. Replay of the same command returns the original result; a second order linked to the same reservation is rejected.
- Ordinary order move to a held destination and move of a linked reservation order are rejected. Completion is blocked until the table no longer has an OPEN order; completed/cancelled reservations release holds. Cashier sees hold status in inbox and availability count and explicitly confirms the group; the backend rechecks it in the same authorized transaction.
- No automatic check-in, no advance booking payment, no manager override, no guarantee of matching a public QR request to a guest identity. Staff must verify actual seating; pending request queue and normal add-to-bill workflow remain staff-controlled. Availability is not a prediction that a walk-in will finish before a future reservation. Reservation receipt layout unchanged. Provider order admission still uses its stricter staging guard.

## Production costing
- Existing inventory/kitchen ledger consumes ingredients by frozen recipe snapshot. A produced component with `PRODUCTION_IN` now uses current weighted carrying value for cost estimation, rather than the last purchase/opening record (which may not exist). Unknown/zero inventory stays unknown, not zero cost. For components without production history the original latest-receipt estimate remains unchanged.
- Actual consumption continues using the existing inventory movement and finance ledger. Estimated cost is not a fixed guarantee of future consumption cost. No new overhead, abnormal waste, or historical accounting migration policy.

## Acceptance status
API/SQLite evidence is not formal acceptance; direct Windows/browser UAT remains open. Commercial gate HOLD. Real provider credentials, historical cutover, native and hardware remain unverified.
