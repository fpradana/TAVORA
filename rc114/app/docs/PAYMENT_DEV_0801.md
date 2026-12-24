# DEV 0.80.1 — Payment & Hardware Completion (PARTIAL)

## Scope
Synthetic loopback-only gateway protocol, not QRIS/EMV-compatible and not connected to any PSP. No money moves. No QR payload, scanning, live webhook, bank settlement, fee, payout, chargeback, refund, partial/mixed tender, vouchers, or member earning for simulated digital settlement. Existing cash paths remain separate. Only the first demo outlet is enabled for digital. Fresh profile (no migration). Do not share LOCAL_CREDENTIALS.json: contains synthetic signing secret and credentials. A local operator with that secret can simulate provider outcomes. HMAC over `TAVORA-SIM-V1\n` + canonical stable JSON, not a real provider raw-body protocol; do not reuse in production. No real customer or payment data.

## Run on Windows
1. Extract source to a new folder, Node 22.13+ (22.x).
2. Run RUN_PAYMENT_LAB.cmd; server binds 127.0.0.1:4308. Do not run another lab on this port.
3. In a second terminal, RUN_PAYMENT_DEMO.cmd. Repeat with same synthetic database; output should be identical (demo assumes original authority and fixture; do not use a modified profile).
4. Open http://127.0.0.1:4308/owner/payment-intents or /owner/payment-reviews using the locally generated owner or finance account. Credentials: demo-data/payment-lab/LOCAL_CREDENTIALS.json. /owner/sales distinguishes payment method and cash remittance; dashboard labels simulated clearing. Review list is read-only, capped at 200.
5. RUN_QA.cmd for full backend regression. No external npm dependency required for lab. Chromium DOM harness needs Python Playwright and Chromium; it injects fixtures, not live HTTP.

## API and invariants
Prefix /api/v1. Authenticated terminal POST /payment/:tenantId/create with commandId, epoch, orderId, version, expectedTotal. Revalidates served order and historical catalog; one pending/captured/settled intent per order. Intent lifetime 5 minutes, expiry is informational only (never unlocks cash/void/add). No external provider cancellation request; signed CANCELLED event represents terminal simulator outcome. POST /payment/simulator-webhook with canonical event (eventId, tenantId, outletId, intentId, amount, currency IDR, status PAID/CANCELLED) and x-tavora-sim-signature. Only the configured tenant/outlet, immutable event ID + body; exact replay returns original result. PAID -> CAPTURED; CANCELLED -> CANCELLED. Wrong amount and inconsistent terminal events retained for manual review, no settlement. Contradictory PAID after CANCELLED can occur after cash fallback; flagged, not auto-refunded or reconciled. Real providers require independent query/verified terminal cancellation, replay controls and dispute resolution before fallback. No automatic takeover or expiry release.

POST /payment/:tenantId/reconcile with commandId, epoch, intentId uses authenticated terminal and active authority, independently revalidates historical prices and served tickets, posts sale and releases table atomically; capture survives failed posting for retry. Exact command replay actor/device-bound. GET /payment/:tenantId/intents (terminal or authorized backoffice), GET /payment/:tenantId/reviews (owner/manager/finance without device). Session revocation enforced by existing auth. Webhook uses synthetic credential not terminal session; never exposes secret in bootstrap or logs. No real external webhook transport or remote trust. No timestamp freshness; immutable event replay protects only this isolated profile. Review data includes known intent events; unknown intent rejected; no operational resolution UI.

## Financial handling
Dr SIM_CLEARING, Cr SALES, TAX_PAYABLE, SERVICE_PAYABLE. Clearing is synthetic only, not cash or bank; separate drawer reconciliation and non-cash remittance rejected. Captured but unreconciled intents are visible in intent list, not yet recognized in journal; not a complete financial report. Both journal and settlement immutable. No automatic receipt queue or printing; formatter labels SIMULATED DIGITAL - NOT REAL PAYMENT. No physical hardware evidence. Existing 0.80 printer worker is still promotion-lab-only.

## Evidence
See PAYMENT_QA.log, QA.log, OWNER_BROWSER_QA.log, PAYMENT_DEMO.log, QA_RESULTS.json. Existing native/framework/PostgreSQL/live browser/186 acceptance gates remain NOT_RUN. Next: DEV 0.85 Commercial SaaS; all gaps preserved.
