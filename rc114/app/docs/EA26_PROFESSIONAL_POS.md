# EA26 — Professional POS Focus
Baseline EA25. Three presentation files changed; no schema, API or transaction logic changes.

- Opt-in, reversible focus mode on order entry and cashier checkout pages; sidebar hidden only for current view. No persistence, no browser fullscreen request, no navigation or rerender of order when toggling. Existing role checks, validation, command journal and recovery remain in force.
- On desktop/tablet focus mode, product catalog and order form have independent scroll areas. Action footer remains outside the form scroll body. Minimum product card height prevents clipped labels/actions. Four columns at >=1250px, three at 841–1249px. Phone retains normal vertical flow with exit action.
- Minor customer typography, category target sizing and focus styling. No dedicated redesign of KDS, Back Office, or new food assets/fonts.

QA: critical TAP 73/73 (before final focus-mode card-height CSS fix); final browser order suite 4/4, checkout suite 4/4 including single actual settlement and recovery, customer suite 3/3 (customer source unchanged after run). Browser uses actual synthetic backend via HTTP bridge, simulated navigation/storage. Images in docs/screenshots_ea26. Tests do not represent native or direct-network acceptance. Checkout screenshot is full-page; on shorter screens checkout still scrolls. No native fullscreen or persistent cart across navigation introduced. Full regression, Windows, APK, hardware and Rembg inference not verified.
Image Studio API TAP: 3/3 PASS.
