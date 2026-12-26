# CP41–45 proposed product acceptance plan

Candidate baseline: 14d841d295e4aa213dcd4a15ffa87a51766b2552. Core CI run 51970019998 four jobs passed at review; Android builds pending, full Playwright skipped. This document is planning only, not acceptance evidence. Commercial HOLD / Production NO_GO.

## Gate before redesign
Use the exact CP40 standalone APK when available. Upgrade in place without clearing data. Record APK source, device, Android version, viewport/font settings and screenshots. Preserve synthetic historical three paid orders, three closed shifts, gross receipts IDR 155925, subtotal 135000, service 6750, tax 14175, tender 250000, change 94075, cumulative variance -1175 if the device still contains the CP25 fixture; record actual baseline before upgrade and explain deviations rather than overwrite data.

## CP41 — Actual rendering audit
Capture matching web and native states for Customer catalog/cart/order progress, Waiter floor plan/queue, Kitchen ticket readiness, Cashier checkout/receipt, Manager approval, Owner summary/reconciliation. Compare hierarchy, density, spacing, typography, navigation, icons and states. Record evidence path, viewport, build SHA and PASS/FAIL/NOT_RUN per case. No visual parity PASS from source inspection alone.

## CP42 — Correct demonstrated visual gaps
Prioritize customer catalog/cart, floor plan and cashier workspace. Use actual RC114 reference and existing tokens; adapt to touch rather than blindly copy desktop. Preserve role boundaries and all financial/session guards. Before/after evidence required.

## CP43 — Shared mode UX
Audit shared routes against equivalent standalone and web tasks; preserve loopback authority and offline cash lane separation. No standalone upload, production sync or new business policies. Exercise disconnect, ambiguous command, retry and recovery states without silent data loss.

## CP44 — Responsive and accessibility
Phone 320/360/390 and tablet 768/1024 dp where available; portrait/landscape, system bars, keyboard, modals, long labels, large font, touch targets, screen reader labels, loading/empty/error states. Mark unsupported cases NOT_RUN. Physical evidence is distinct from browser and emulator evidence.

## CP45 — Consolidated delivery
Run configured core and Android CI and full Playwright matrix where supported. Verify canonical manifest DAG and handoff. Retain historical evidence. Report unresolved external gates: independent UAT, formal PRD acceptance, hardware printer, LAN, production security and business policy approvals. Do not merge main or change frozen RC114.

## Combined physical QA priority
1. In-place upgrade and historical reconciliation.
2. Open synthetic shift; customer order, waiter confirmation, kitchen partial completion guard, served state, customer bill request.
3. Switch roles and force stop/restart; verify active session and pending order persist. Test guest rotation/table change isolation using synthetic data.
4. Test valid payment and underpayment, repeat taps, receipt and shift reconciliation; stale/duplicate approval scenarios with no unintended financial effect.
5. Airplane mode standalone persistence; capture actual network settings and restart evidence. Shared/offline mode acceptance is separate.
6. Capture six-role screenshots, safe area, keyboard and chart zero state. Record observed failures; do not infer PASS from screenshots that do not show the tested behavior.

Use Instant for source review, evidence matrix and bounded fixes; delegate actual rendering/terminal work only when necessary. One writer at a time. No agent CI polling.
