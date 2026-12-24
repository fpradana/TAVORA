# RC61–RC66 — Local delivery simulator foundation

RC61 requirement WEB-002 and scope; RC62 scoped external record lifecycle; RC63 HMAC raw-body authentication, expiry and idempotency; RC64 SKU mapping, price reconciliation and manager retry; RC65 back-office workspace; RC66 regression and packaging.

Six new API/SQLite tests and 1,234 existing registered tests passed on Linux Node 22.16. No failure/skip/cancellation in final runs. A direct browser probe was blocked at localhost navigation; 3 browser scenarios remain unexecuted, isolated shutdown passed. Windows Node 26 has not been validated on RC66; prior Windows evidence is historical only.

Design decisions: simulator off by default, explicit per-outlet enablement, environment-only key, strict matching of base catalog total, no automatic sale or stock/ledger mutations. APPROVED is external review only. No live GoFood/GrabFood/ShopeeFood integration, provider cancellation or delivery settlement; provider adapter and full order admission remain implementation gaps. Historical business date cutover, production overhead/abnormal waste and reservations/actual POS occupancy coordination also remain open. Formal/independent acceptance NOT_RUN, commercial gate HOLD.
