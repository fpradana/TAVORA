# BETA 0.1 PREP 03 — Hardware & Android gate (PARTIAL)

## Run the local synthetic preview
Extract into a fresh writable directory. Node.js 22.x >=22.13. Run `RUN_BETA_LOCAL.cmd`, then open http://127.0.0.1:4310/beta. Preserve existing data; no real customer data or money, no public network or LAN. Existing runtime remains 0.90.27. Web works with the local server, not independent of it. No npm installation is necessary for the web preview.

## Receipt copy / Windows printer acceptance
1. Install the printer using its official Windows driver; use Windows printer test page first. Do not install unknown drivers or expose a printer over public networks.
2. Use a synthetic sale (see beta landing page). Log in as the same cashier and device that settled the sale. Open Riwayat struk > Detail struk > Cetak salinan. Select 58 or 80 mm to match the paper.
3. In the browser print dialog choose the installed printer (or Save as PDF for a dry run), choose the matching media size, scale 100%, turn off browser headers/footers, and verify the preview before printing. Driver settings determine supported paper lengths, margins, cutting and handling of long receipts. 50/72 mm content widths leave a margin for the corresponding rolls.
4. Compare line quantities, totals, cash received and change with the original settlement. Copy is explicitly synthetic and historical, not proof of actual payment, not an official tax invoice and not adjusted for later refunds. Split/merge references are carried from the existing settlement snapshot.
5. Cancel a print and repeat it. Check that no new payment or journal is created. Disconnect printer and confirm that browser/app does not claim successful physical delivery. Record printer make/model, driver version, paper size and outcome (no credentials, no real customer data). Physical print acceptance is NOT RUN here.

No native Bluetooth, USB or LAN integration, no direct ESC/POS, no print-spool delivery confirmation. Browser may offer a print-to-PDF option; the app does not generate or store a PDF itself. Printing is not a financial mutation. Detail uses authenticated GET /shared/{tenant}/receipts/{orderId}, already scoped to settling cashier and device. Receipt list remains capped at 100, deep links use the exact ID. Basic snapshot arithmetic must match before print UI is shown.

## Android status
Both standalone QA profiles were staged (102 source files each). Node/npm passed; lockfile, SDK root/platform 37/tools/ADB and JDK 17 QA baseline were blocked. Registry probe failed. JDK 21 present but not the selected QA baseline. No dependency resolution, actual Gradle APK build or device installation occurred. No APK is included. Do not weaken signature or bundle checks or use force/legacy-peer-deps. The existing project requirements are retained, not independently validated against actual Expo tooling in this checkpoint.

On Windows use `RUN_ANDROID_BETA_PREFLIGHT.cmd`. Follow `ANDROID_ENVIRONMENT_RECOVERY_DEV_0921.md` if present (see corresponding environment recovery guide under docs), including explicitly bootstrapping a lock, verifying its digest, SDK/JDK setup, then building with `RUN_ANDROID_ACCEPTANCE.cmd build` (offline) or `RUN_ANDROID_SHARED_ACCEPTANCE.cmd build` (shared). Use existing install and observation runners; no production credentials or destructive device reset. Test physical device and offline restart before any native pilot.

## Evidence
- QA_BETA_PREP03_HTTP.log: 61/61 Node tests, exit 0; covers beta launcher, ops, scoped receipt API, hardware simulator and Android tooling (not physical hardware).
- QA_BETA_PREP03_BROWSER.log: 2/2 focused Chromium injected DOM + actual HTTP bridge scenarios. Print dialog invocation is stubbed; print CSS emulated. Not direct browser network, not OS printing. Screenshots in screenshots_beta_prep03.
- QA_BETA_PREP03_BROWSER_PARTIAL.log: broader run timed out after 7 completed scenarios, no complete result.
- ANDROID_PREFLIGHT_BETA_PREP03_{OFFLINE,SHARED}.log and ANDROID_REGISTRY_BETA_PREP03.log: actual blocked checks.
- Full regression, Windows, physical printer and native device acceptance not rerun.

## Next
PREP 04: critical local web QA and tester packaging. Treat web-only synthetic early access separately from native beta and real-money deployment; physical printing and Android must still pass before declaring those capabilities ready.
