# Early Access 03 — Seeded menu photography & visual polish

Scope: closed local synthetic web beta only. Customer-facing menu refreshed with a compact table context, responsive 3-column desktop / 2-column mobile photo grid, local category placeholders, consistent image aspect ratio, readable prices and cart shortcut with total. No public LAN or external image requests.

## Fresh setup vs existing data
- Fresh `RUN_BETA_LOCAL.cmd` (PowerShell ` .\RUN_BETA_LOCAL.cmd`): six seeded items, four photo references (Nasi Goreng, Es Teh, Mie Goreng, Es Jeruk), two explicit nulls (Telur Dadar, Air Mineral). Each new item has synthetic inventory ingredients/recipe. Stock allocation for new ingredients is included during new offline terminal setup; physical native offline validation remains pending.
- A previously provisioned beta database is NOT automatically modified or expanded. Existing exact legacy Nasi Goreng and Es Teh seed identities receive display-only image fallback; other items without an image use category placeholder. Run in a fresh extracted directory with no copied demo-data to see all six items. For old records, follow existing backup/restore and update instructions. Never reset a database containing transactions just to see the new demo menu.
- Optional `imageKey` in versioned catalog JSON represents a local demo asset. Unknown keys fall back; paths served through allowlist only, no arbitrary paths or external URLs. Owner editor and CSV update preserve image key on unchanged name/SKU. No image-upload workflow, image library or real merchant photography in this milestone.
- Four generated illustrative photographs cropped from one AI-generated collage, compressed WebP. Three local handcrafted SVG placeholders (food, drink, generic). Photograph is illustrative, toppings may differ from actual order. No real restaurant images or external service dependency. Total media assets ~240 KiB.

## QA
- See EA03_FOCUSED_QA.log, EA03_MEDIA_QA.log, EA03_CRITICAL_QA.log and EA03_BROWSER_QA.log. Chromium uses the existing HTTP bridge and image bytes retrieved from real local HTTP then substituted as data URLs in the harness; actual CSP/asset paths separately tested through HTTP. Direct-network browser, Windows Node 26, physical printer, Android APK and native acceptance not verified. Full regression not rerun. No production deployment or real money.
- Screenshot paths: docs/screenshots_ea03/customer_desktop.png and customer_mobile.png (actual rendered customer application with synthetic data).
- Run `node --experimental-strip-types --test tests/customer-media.test.mjs` for specific image/seed tests and `RUN_BETA_CRITICAL_QA.cmd` for beta regression. Python/Chromium harness is environment-specific; not necessary to run app.
