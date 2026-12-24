# EA65–EA70 — scoped workflow completion

Base: EA64. This is a focused incremental batch, not a full screen-by-screen audit or a design freeze.

| Iteration | Actual change |
|---|---|
| EA65 | Source review of customer boot, stale catalog, owner list and waiter polling |
| EA66 | Back Office read-only list retry; status filters where the list exposes status, transfer and stock count tables |
| EA67 | Waiter search by table/reference, status and reset; guard against filter changes during polling |
| EA68 | Scoped active outlet display name in customer menu; no branding editor or logo upload |
| EA69 | Read retry; stale cart retained until explicit confirmation to clear; pending order uses existing reference |
| EA70 | Consolidated regression and distribution verification |

Menu recovery does not automatically resubmit a write. Existing catalog validation and recipe compatibility rules are unchanged. A no-op catalog publication is intentionally not considered media-compatible; the first browser test hit that guard. The corrected scenario uses a genuine image-only publication. A structural catalog edit still requires the established recipe publication workflow before orders can be accepted.

## Acceptance gates
- Linux synthetic web: automated Node and HTTP-bridge Chromium evidence in `qa_ea70`.
- Direct browser networking, Windows host, phone over LAN, printer, APK/iOS, real payments and production: not validated in this batch.
- No paid dependencies, no schema or settlement algorithm changes. No per-iteration ZIP files created.
