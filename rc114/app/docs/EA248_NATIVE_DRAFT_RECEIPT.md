# EA248 — Native navigation, customization, held drafts and receipt preview

Baseline EA242 verified against all 2,581 prior manifest entries. Synthetic lab only; runtime version 0.90.27 unchanged.

## Implemented scope
- EA243: role-scoped unified home separates operational workspaces from recovery. Cashier can open shift and receipts directly; waiter can open service directly. Existing gates remain authoritative.
- EA244: shared waiter modifier groups display selected count, minimum still needed, and maximum reached. Adding beyond the maximum is prevented, but removing selected options remains possible. Selection subtotal uses the existing catalog quote/selection function. Incomplete choices cannot be added through the button. Existing append, catalog version, quantity merge, storage and submit checks are unchanged. The amount is a selection subtotal, not the final taxed bill.
- EA245: offline held draft search by label and reference, with full count and empty filter state. Label validation mirrors existing trimmed length and control-character rules. Search never changes any active or held draft; recall and delete use existing revision-guarded workspace methods. Existing cap of 20 and close-shift checks remain unchanged.
- EA246: validated shared cash receipt text preview with 32 or 48 Unicode code points per line for illustrative 58/80 mm paper. No actual paper metric, printer encoding, pairing, SDK, driver, transport or printer command is provided. The full existing COPY/synthetic disclaimer and amounts remain present; the existing share function still sends its original unwrapped text. The preview is available only when the receipt is fresh.
- EA247: repeat Android readiness for both profiles; independent UAT delta includes rotation, font, role routes, option limits, hold/recall, receipt scope and printer proof. No dependency install or native build performed.
- EA248: regression and source manifest. No new dependency, API, schema, journal, settlement or command protocol changes.

## Device acceptance
Read `docs/EA218_NATIVE_RECOVERY.md`; run `CHECK_ANDROID_READINESS.cmd --registry`. Do not treat a successful source stage as a build. Once dependencies and SDK are available, run the existing acceptance steps for the matching profile. Retain source and lock hashes. Complete the delta UAT in addition to earlier cases. Physical receipt proof requires a separately validated printer integration; a text share or preview is not such proof. Never clear local SQLite or SecureStore with unresolved commands.

## Upgrade
Extract into a fresh folder and run VERIFY_TAVORA.cmd. Keep EA242 and a verified pre-upgrade database backup. Use synthetic data for pilot tests. Native visual acceptance, independent UAT, commercial design freeze and production remain open.
