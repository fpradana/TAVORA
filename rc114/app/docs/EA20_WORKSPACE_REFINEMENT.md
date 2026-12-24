# EA20 — Order Entry & Finance Experience
Baseline: TAVORA EA19, extracted from the full source ZIP. Six application files changed: customer JS/CSS, ops JS/CSS, owner JS/CSS. No schema, seed, API, settlement engine, launcher or credential changes.

## Implementation
- Customer: compact mobile masthead; category item counts; selected quantities aggregated across variants/modifiers; card states update only after successful storage; search empty state with reset action. Existing checkout, pricing, storage and request replay retained.
- Cashier and waiter order entry: product selection badges, editable touch +/- quantity controls bounded to 1–99, per-line estimated subtotal including selected variant and options, overall estimate, two-column tablet layout. Selection badges count only valid integer quantities. Existing order validation and durable command journal remain authoritative. No change to table availability rules.
- Finance: partial recorded operating result and trial balance difference highlighted separately, two comparative magnitude bars with signed values, provisional balance sheet alongside; all existing accounts, export, treasury and drawer information retained. Not a full profit-and-loss statement. Treasury labels improved.

## QA
- Critical regression: 73/73 PASS, exit 0; rerun after order/finance CSS and label corrections, before final mobile-only customer search layout CSS.
- Workspace Chromium: 3/3 PASS, exit 0, after final order/finance changes. Actual backend through HTTP bridge with injected assets and simulated navigation/storage: finance figures equal API, responsive layout at 390 px, 1024 px tablet order entry, horizontal touch stepper geometry, modifier subtotal, selected counts after search, cashier request actually accepted by API and waiter item removal. Did not settle that request or submit the waiter order.
- Customer Chromium: 4/4 PASS, exit 0, after final customer CSS. Base six-menu profile, category/filter/search reset, fallback, selected counts, storage failure, checkout sheet, guest validation and idempotent retry after lost response. Not the live 10-menu profile in these screenshots.
- Screenshots are captured from actual app code with Chromium HTTP bridge, not mocks of visual layouts. No full regression, direct-network browser, Windows, Android, printer or device acceptance rerun. Existing live-demo data profile retained. No external upload, bundled fonts or complete redesign of remaining pages. Synthetic localhost beta only; not production ready.
