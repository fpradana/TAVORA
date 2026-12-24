# Early Access 06 — Product-led customer redesign

Baseline: EA05. Local synthetic preview only. No schema, API, financial, Android or role workspace change.

- Fooding reference inspired: compact header, single search, visual category navigation, product-led floating artwork, white cards, restrained warm accent. Retains demo brand Dapur by TAVORA, not the restaurant's production branding.
- Four EA05 images are reused and processed with a border-connected near-neutral background mask for transparent WebP; no new generated images. Two category placeholders remain. Transparent masks are approximations and may retain some edge artifacts.
- Detail uses dark curved showcase, large uncropped image, a single visible title, selectable option rows and quantity controls. The title remains available for dialog accessibility.
- On screens up to 840px, the existing cart form is moved into a native modal dialog, preserving the same DOM nodes and data; opens from header or floating cart, closes with button/Escape, moves back on desktop resize. Successful or ambiguous submission dismisses sheet to display status and recovery. Desktop retains sticky cart. Photos shown in cart rows. Same sessionStorage key and same server-side price validation and request idempotency.
- Existing catalog, checkout, backup, restore and user data are unchanged. Use existing documented backup/update procedure. No new seed menu items.

## Evidence
- `EA06_CRITICAL_QA.log`: final 67/67 PASS, exit 0. Initial run 66/67 due to old exact title assertion; updated test asserts new cart heading and dialog; no business test removed. Initial log retained.
- `EA06_BROWSER_QA.log`: four grouped scenario checks PASS, exit 0. Chromium HTTP bridge uses actual HTTP API and asset bytes, with sessionStorage/UUID simulation. Mobile checkout sheet open/close/Escape, desktop resize, preservation of form, failed storage, filter/search/fallback, guest validation, lost response and identical retry command covered.
- `screenshots_ea06/`: actual Chromium captures. Not a mockup.
- Full regression, direct-network browser, Windows Node 26, native Android/iOS, physical printing, LAN QR and accessibility audit not performed. Not for real transactions. Other workspace visual redesign deferred.

Run `RUN_BETA_LOCAL.cmd` (PowerShell: `.\RUN_BETA_LOCAL.cmd`) and open `http://127.0.0.1:4310/customer`. Stop prior server first. For existing data follow EA01 backup/restore instructions.
