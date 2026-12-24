# EA236 — Native adaptive worklists & receipt history

Baseline EA230 verified against its file manifest before changes. Synthetic lab / source-only pilot, not a native binary. Runtime version remains 0.90.27.

## Consolidated scope
- EA231: waiter menu choices show name, SKU, price and selected state in product cards, using the existing catalog and guarded draft selection. No image download, invented imagery or price calculation changes.
- EA232: reusable measured-width adaptive grid for loaded cashier requests/orders, waiter tables/menu, KDS/service tickets and receipt history. Cards use one to three columns (cashier and receipt history capped at two); larger system font sizes reduce column count. Existing keyed children and selection actions remain intact. Checkout and offline sales keep their existing single-column layout. No claim of device visual acceptance.
- EA233: native shared receipt history parses an untrusted response into bounded receipt summaries (max 100, unique valid order IDs, safe integer money values, cash arithmetic, valid names). Search by table or order reference is read-only, retains server order, and shows the sum of the filtered loaded data. The API scopes receipts to the current cash actor and device. This is NOT an outlet-wide financial report, date filter, or historical server pagination. A failed refresh locks opening details until a valid refresh. The existing detail validation and COPY sharing remain unchanged.
- EA234: refreshed Android readiness and device acceptance checklist. No SDK installation, dependency resolution, native build, printer or real device testing.
- EA235: queue minimum sequence calculated in a loop instead of a variadic Math.min call; duplicate sequence matches cannot be selected for exception reporting. No mutation to pending event data, no replay change, no new permissions. Queue stress test uses 160,000 synthetic events, not a native rendering benchmark.
- EA236: targeted tests, syntax and pure-module typecheck, Node release regression, consolidated handoff and integrity manifest.

## Native acceptance
Follow `docs/EA218_NATIVE_RECOVERY.md`. Use a fresh stage directory and matching build evidence. Test all earlier native cases and `docs/EA236_NATIVE_DELTA_UAT.csv`. Confirm landscape/portrait, increased system font size, keyboard, touch targets, wrapping and selected draft retention on physical devices. The measured grid algorithm passed synthetic checks; actual RN layout has not been rendered. Do not interpret the scoped list subtotal as the outlet's sales or bank reconciliation.

## Upgrade and rollback
Extract to a new directory. Run VERIFY_TAVORA.cmd and CHECK_TAVORA.cmd for web, CHECK_ANDROID_READINESS.cmd --registry for native. Keep EA230 and verified pre-upgrade database backup. Do not delete SQLite or SecureStore when pending events exist. No schema, API, settlement algorithm or new dependency changes. Independent UAT, production acceptance and design freeze remain open.
