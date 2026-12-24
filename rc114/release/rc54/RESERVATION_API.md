# Reservation workspace — local synthetic pilot

URL: `/ops/reservations` (existing operations shell); actual local API prefix `/api/v1/reservations/{tenantId}/`. Original PRD path `/tables/reservations` remains a requirement reference, not a second implemented URL. All commands require a resolved authenticated session scoped to the outlet and an active shared authority. Reads require the waiter capability, including a suitable WAITER device. The browser uses Jakarta, Makassar or Jayapura outlet timezone; time fields are converted to epoch milliseconds before submission.

| Method and action | Request | Result |
| --- | --- | --- |
| GET list | `from`/`to` epoch ms, max 31 days | max 200 bookings, explicit truncation, table choices, outlet timezone, strict overlap policy |
| POST create | commandId, name, contact, party, startMs, durationMinutes, tableId (null allowed) | id, status, version |
| POST edit | create fields plus id and current version | id, status, incremented version |
| POST arrive | commandId, id, version | ARRIVED |
| POST complete | commandId, id, version | COMPLETED |
| POST cancel | commandId, id, version, reason | CANCELLED; reason audited |

Rules: name 1–80 chars, optional contact up to 80 chars, party 1–100, future start time, duration 15–720 minutes; assigned table must exist and fit party capacity. Same-table active reservation intervals are half-open, so adjacent schedules are permitted. Arrival is allowed between 30 minutes before start and the end; it is refused if an active POS order or another arrived booking occupies the table. Booking and arrival do not themselves hold or allocate a POS table. Staff must still coordinate seating and actual orders. Manager override is not configured; all role sessions are subject to the same strict overlap rule. An unassigned reservation is not a capacity guarantee.

Request replay returns the original minimal result for the same authenticated actor, command UUID and payload. A different payload or actor is rejected. Changes use a single SQLite transaction, with an immutable event trail. On an uncertain browser outcome, retry the exact in-memory command; if the page was closed, inspect the schedule before creating a new booking. Durable UI recovery without storing guest data is not provided yet. Never use actual contact data in the synthetic pilot. Production privacy policy and retention remain open.
