# EA11 — Commercial Interaction (local synthetic web beta)

Baseline EA10, unchanged server, schema, customer menu and commercial demo dataset. Use PowerShell ` .\RUN_BETA_COMMERCIAL_DEMO.cmd` from the extracted root (without the leading space); then /ops and choose Kasir or Waiter. Stop the previous server first. Normal launcher remains unchanged. Open a shift before settling a served order. Keep earlier tester databases and backups; do not overwrite or reset them.

## Implemented
- Cashier floor view groups active tables by active catalog area. Filters show counts for available, open bills, pending requests; open bills have priority if a table also has a pending request, which is shown separately on its card. Filter selection survives automatic list redraw within the page. Positions and table icons are illustrative, not a configurable physical layout.
- Cashier/waiter order entry shows selected quantity and estimated subtotal (base or selected variant price plus selected modifiers). Tax, service and discounts are excluded; final validation and quote remain server-owned.
- Cash checkout: separate bill/payment panels, method card, inline member/voucher fields, exact amount and suggested cash denominations recomputed for the current total, insufficient-payment indicator, change and full-width payment button. Split/move links remain accessible under Tindakan tagihan. Existing pending command journal and settlement API unchanged. Cash only.

## Evidence
- Node v22.16.0 critical regression 71/71, exit 0, `EA11_CRITICAL_QA.log`.
- Chromium 5/5, exit 0, `EA11_BROWSER_QA.log`. Injected actual app JS/CSS and HTTP bridge to a real isolated commercial demo SQLite backend. Covers status filters, empty state, subtotal and topping, unserved checkout gate, kitchen/service, opening shift, underpayment error, exact and suggested cash, mobile 390px width, one settlement and release of table. Browser network/storage/navigation simulated; no direct-network or physical-device claim. Screenshots captured during tests.
- `node --check` on modified JS passed. No full regression, voucher-specific UI rerun, timed polling-specific acceptance, Windows, Android, printer or production test in EA11.

## Deferred
Finance individual screen redesign, upload menu images, expanded data seed, richer customer menu, reusable global toast/skeleton and editable floor plan. Current data and all baseline modules preserved; EA11 is focused on operational interactions, not a complete redesign. Local synthetic use only. No LAN/public exposure or real payments. Production NO-GO.
