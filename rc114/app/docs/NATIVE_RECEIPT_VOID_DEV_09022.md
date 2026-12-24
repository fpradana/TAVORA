# DEV 0.90.22 — Receipt detail, share-copy and supervisor void

## Changes
- Cashier list links to `/unified/receipt/[id]`; GET `shared/{tenant}/receipts/{order}` reads the immutable cash settlement rather than the current catalog or first 100 list. Same tenant/outlet/actor/device required; supervisor and other roles denied; missing/cross-scope ID is 404. Historical line names include variants/modifiers. Client checks arithmetic, ID, totals and cash change before presenting data.
- OS share sheet exports a text COPY explicitly marked synthetic, with no new payment or ledger changes. It is not physical reprint, no printer queue, no proof of delivery. Never share actual customer data from this lab. No timestamp fabricated where original snapshot lacks one.
- Native SUP workspace exposes open order selection, reason validation, confirmation bound to current order/version/epoch/refresh generation, and durable mutation recovery. Cashier cannot make native void; SUP native command allowlist permits only void. Existing backend SUP capabilities are broader; server continues prior authority/version/kitchen/payment rules and records audit; void role checked before replay, reasons reject control characters. No separate maker-checker approval for void, no refund. Rejected command stays pending for manager fence; no blind deletion or retry with a new ID.
- No database schema/profile change (v10). Previous APK evidence not valid for 0.90.22; use fresh extraction and synthetic target; never clear pending data.

## Windows steps
Run `RUN_NATIVE_RECEIPT_VOID_QA.cmd`. Start `RUN_UNIFIED_LAB.cmd` and `RUN_OPS_DEMO_SETUP.cmd`. To test supervisor, create a synthetic SUP staff account and a dedicated TERMINAL device in owner administration; store credentials locally only. Use a separately registered CASH device to create/pay orders. Build shared QA with `RUN_ANDROID_SHARED_ACCEPTANCE.cmd inspect`, `bootstrap` (only if missing lock), `build`, `install <evidence-directory> emulator` or `usb`. Follow the existing build guide in `NATIVE_SHARED_BUILD_DEV_09021.md` using current version metadata. Do not uninstall an active device. Run shared scenarios in `NATIVE_SHARED_DEVICE_QA_09022.csv`.

## Evidence
- `QA_NATIVE_RECEIPT_VOID_09022.log`: 61/61, 8 new tests with actual HTTP/SQLite and pure validation; journal in new HTTP suite is in-memory, existing native unified suite covers SQLite journal protocol separately.
- `STATIC_09022.log`: 76 TS/TSX parsed, relative imports resolved; no framework typecheck.
- `TYPECHECK_CORE_09022.log`: exit 0 (core only).
- `QA_FULL_09022.log`: interrupted; 828 pass lines and zero fail lines before stop; no full suite claim.
- `ANDROID_PREFLIGHT_09022.log`: stage verified, Java pass, lock, SDK 37 and ADB blocked; `ANDROID_BUILD_ATTEMPT_09022.log` stops at missing lock. No APK, no device or fresh browser QA. 186 formal product acceptance remain NOT_RUN. Production NO-GO.
