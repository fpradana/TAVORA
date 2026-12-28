# CP40 upgrade / CP41 physical evidence checklist

Candidate APK source commit 14d841d295e4aa213dcd4a15ffa87a51766b2552, CI run 51970019998. Planning only. All cases NOT_RUN until evidence recorded. Synthetic standalone QA only. Do not clear app data or uninstall to force upgrade; stop on signature or migration failure.

## Batch A — baseline and upgrade
A01 Record existing app version, device/Android version and Owner reconciliation before installation.
A02 Install exact standalone artifact over existing app; record version/build and installation result.
A03 Compare all historical orders, shifts, receipts and reconciliation before/after. If CP25 fixture unchanged: 3 paid, 3 closed, gross 155925, subtotal 135000, service 6750, tax 14175, tender 250000, change 94075, cumulative variance -1175 IDR. Otherwise use observed pre-upgrade baseline.
A04 Capture six role initial screens with system bars visible.

## Batch B — critical lifecycle
B01 Open synthetic shift with 500000 IDR float; place one Nasi Goreng and one Es Teh on available table. Expected only if existing QA menu/rates unchanged: subtotal 50000, service 2500, tax 5250, total 57750.
B02 Waiter confirms; Kitchen one of two items ready must block completion; two ready permits completion. Timer must not reset on start.
B03 Waiter serves; Customer returns to same session and sees active served order; customer bill request succeeds once.
B04 Switch roles, force stop and restart before payment; verify same session and order. Capture actual restart procedure.
B05 Underpayment blocked; tender 100000 gives change 42250 if total 57750. Confirm once, repeat action where UI permits, verify one payment and receipt.
B06 Close shift with expected counted cash 557750 if above is sole sale; verify owner deltas and history.

## Batch C — isolation and recovery
C01 Create a separate synthetic guest/session; prior guest order must not appear. Test table change and return without exposing previous guest data.
C02 Exercise duplicate assistance and approval controls; stale approval must not mutate locked order. If UI cannot construct negative case safely, mark NOT_RUN and retain automated evidence separately.
C03 Airplane mode, Wi-Fi off, force stop/restart; verify standalone history. Restore connectivity afterward. Shared/offline cash modes require separate tests.

## Batch D — visual audit
D01 Customer catalog/cart/progress; D02 Waiter floor plan/queue; D03 Kitchen active ticket; D04 Cashier payment/receipt; D05 Manager approvals; D06 Owner summary/reconciliation including zero shift. Compare matched RC114 web states, not unrelated screenshots.
D07 System bars, long labels, keyboard/modal, large font, touch targets. Record viewport and font scale. Tablet and other unavailable configurations NOT_RUN.

For each case record status PASS/FAIL/BLOCKED/NOT_RUN, actual observation, screenshot/video filename, expected result and defect ID. Stop on data loss, duplicate payment or session leak. Never infer unseen behavior from static screenshots. Commercial HOLD / Production NO_GO.

## Latest verified QA candidate — 2026-12-28

Use the standalone artifact from [CI 52278206305](https://github.com/fpradana/TAVORA/actions/runs/52278206305/artifacts/18044117048), build source `b502cf40b6a980aa1a7633f8c8275300507b7dcb`, APK SHA-256 `216281c6076d95dd6e6b4d777034b8cfd61dae1c37db2ef6f46810b8b35bc1c3`, version 0.90.27. The final Prisma-only source commit `a45435c0df4fc1b01588d72758522edf63d38b28` retains the exact native source marker; core CI 52279826967 passed. The earlier CP40 artifact remains historical evidence. All physical cases remain NOT_RUN and the no-uninstall/no-data-clear instructions above apply. Actual upgrade signature compatibility is unverified; stop on installer failure and record the exact error. Commercial HOLD / Production NO_GO.
