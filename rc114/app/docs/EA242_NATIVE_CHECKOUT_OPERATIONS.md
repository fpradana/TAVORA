# EA242 — Native checkout & bounded operational worklists

Baseline EA236 verified against all 2,559 prior manifest entries. Synthetic lab only; runtime version 0.90.27 unchanged.

## Implemented scope
- EA237: shared AdaptiveSplit and Pager components, measured width and system font scale, no unmount of form subtrees on orientation changes. Existing tokens retained; not a complete native design-system rewrite.
- EA238: shared cash checkout splits bill and payment form into two panels when both can fit (330 dp minimum per pane at normal font, plus 16 dp gap). At larger font scales or on phones it remains stacked. Cash preview distinguishes invalid input, shortage and change; exact-cash button sets input only. Existing member/voucher check key, readiness, settlement validation and durable command guard remain authoritative.
- EA239: offline terminal searches only authorized recipe selections (name, variant, modifiers and SKU), 24 visible per page. Draft mutations still call the same revision-guarded workspace. Orders can be searched by ID/status, filtered, and paginated 25 at a time. A selected open order is still selected when hidden by a filter; its ID is explicitly shown in the payment panel. Filters cannot allocate stock, remove draft lines or settle orders.
- EA240: offline summary presents locally recorded cash sales, open bills, held drafts and unacknowledged events separately; conflicts explicitly require supervisor review. Queue diagnostics render at most 50 filtered events on a page. Counts and exception report validation continue to use the whole loaded queue. This reduces rendered cards only, not SQLite query or JS memory use; no runtime benchmark is claimed.
- EA241: Android readiness check and physical device delta UAT. Both profiles remain blocked on lockfile, registry, SDK/ADB and JDK 17. No APK or iOS build.
- EA242: targeted regression and source integrity packaging. No schema, API, authorization, protocol or settlement algorithm change; no new dependency.

## Test on a device
Use `docs/EA218_NATIVE_RECOVERY.md` for the existing Windows build handoff; run `CHECK_ANDROID_READINESS.cmd --registry` first. Retain the lock hash and matching source marker after building. See `docs/EA242_NATIVE_DELTA_UAT.csv` and the earlier device cases. Verify font scale, rotation while editing voucher and cash, stale quote rejection, receipt arithmetic, authorized recipe filtering, held draft recall, pending event selection after page changes and sync, and navigation from each role. Layout arithmetic tests are not device rendering tests. Never clear SQLite or SecureStore with pending transactions.

## Upgrade
Extract into a fresh folder and run VERIFY_TAVORA.cmd. Keep EA236 and a verified pre-upgrade database backup. Use synthetic data for pilot testing. Native visual acceptance, hardware printer, independent UAT, commercial design freeze and production remain open.
