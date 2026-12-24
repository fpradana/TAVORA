# DEV 0.90.20 — Native Commerce & Feature Parity (PARTIAL)

## Scope
This is a source-level shared online native workspace improvement. No server schema or financial algorithm change (profile v10). Dedicated offline mode remains separate and supports only its authorized offline cash lifecycle. No voucher or member redemption offline.

- Native waiter: select active menu, explicitly choose variant when available, choose options with required group/min/max and catalog quote validation, merge identical configurations up to 99 quantity, distinct configured lines up to 30, remove/reset draft. Stale catalog version invalidates draft. Server validates submitted prices, version, table, and line data independently. Draft clears after attempted submission; in ambiguous failure, inspect recovery before recreating it. Draft persistence before submission is not implemented.
- Native checkout: active member lookup, voucher quote, same server-side computation as web; quote binding includes order ID, version, authority epoch, codes, refresh generation. Input changes and focus loss invalidate review. Pay carries expectedTotal only for voucher and memberId when used. No reservation of voucher redemption; server revalidates on settlement. Read-only check is not recorded as a mutating command. Durable payment response verification now requires expected discounted amount and matching loyalty/voucher IDs, preventing malformed success from clearing pending record.
- Source-only UI: accessible button labels, selected labels, required inputs, inline error feedback. Native layout/keyboard/touch accessibility are NOT_RUN. No native screenshot claimed.

## Tested evidence
`RUN_NATIVE_COMMERCE_QA.cmd` runs 8 tests (5 pure helper, 3 actual HTTP/SQLite). Actual 2 x Nasi Goreng with egg subtotal Rp80,000; original total Rp92,400. Fixed member voucher Rp10,000; net Rp70,000, service Rp3,500, illustrative tax Rp7,350, total Rp80,850. Cash Rp100,000 -> change Rp19,150. Inventory eggs 20 -> 18; 7 loyalty points. Response lost after actual commit; exact replay returned same settlement; one receipt, one voucher use, balanced ledger. Variant+required-group test uses catalog fixture, not an actual native device or variant HTTP test. Full Node regression 883/883; owner DOM fixture 103/103; operational DOM + HTTP bridge 12/12. Final UI-only error placement refined after regression; static re-run. Native framework typecheck and device build not performed: registry EAI_AGAIN, lockfile absent, Android SDK 37 and ADB absent. Actual build runner exits 1 LOCKFILE_MISSING. No APK. All 186 product and 14 prior offline-device scenarios NOT_RUN.

## Windows testing
1. Extract fresh source folder; preserve existing SQLite data and signing keys.
2. `RUN_UNIFIED_LAB.cmd` then on separate terminal `RUN_OPS_DEMO_SETUP.cmd`.
3. `SETUP_ANDROID_ISOLATED.cmd`, then `RUN_ANDROID_UNIFIED.cmd emulator` (or `usb`) for shared ONLINE development workspace. Use WAIT/CASH/KIT credentials from locally generated OPS_DEMO_LOCAL.json; do not expose credentials in QA evidence. Create a synthetic member and voucher in owner workspace first. For variant selection create a versioned catalog and matching recipe in owner/API before ordering; existing demo catalog includes egg modifier but no variant.
4. Follow `NATIVE_SHARED_DEVICE_QA_09020.csv`. Actual shared UI acceptance is separate from the existing bundled **offline** QA package. That package intentionally blocks shared workspace; it cannot prove this new shared native UI. `RUN_ANDROID_ACCEPTANCE.cmd inspect/bootstrap/build` applies to offline QA only.
5. Use `RUN_NATIVE_COMMERCE_QA.cmd` for protocol tests without SDK, `RUN_QA.cmd` for full regression.

## Remaining gates
Native framework typecheck and build, actual device QA and accessibility, shared standalone QA build profile, native receipt detail/reprint, supervisor void, polling, draft recovery before send, shared mixed/partial payments and refund, physical printer, production API and Postgres/RLS. No release approval. See feature parity and updated acceptance audit CSV for source review; prior rows not re-audited are explicitly marked.
