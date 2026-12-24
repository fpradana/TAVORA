# EA89–EA94 | Clean synthetic onboarding, CSV imports, QR export

One consolidated package from EA88. No intermediate builds distributed. Scope: local synthetic closed pilot, not production provisioning.

| Workstream | Implementation |
|---|---|
| EA89 | Separate empty local profile, owner account only; no demo menu, stock, tables, devices, history, or offline grant. Explicit profile marker and quick login disabled even on reopening. |
| EA90 | Existing catalog category/area/table, supplier, ingredient and recipe editors usable from the clean profile; setup staff indicator counts non-owner memberships. |
| EA91 | Append-only menu CSV validation/preview and version-checked publication; ingredient CSV read-only preview and atomic replay-safe batch insertion. |
| EA92 | Existing manual user/device enrollment, not a new full onboarding wizard; no automatic offline grant. |
| EA93 | Download individual local table QR as 400 × 400 SVG with quiet zone; can print via external viewer. |
| EA94 | Regression, browser bridge QA, source manifest, tester instructions. |

## Start a clean profile (synthetic only)
Extract to a new folder, Node.js 22.x >=22.13, then run VERIFY_TAVORA.cmd. Start from CMD/PowerShell:

```
.\CHECK_TAVORA.cmd --clean "C:\TavoraData\restaurant-test"
.\START_TAVORA.cmd --clean "C:\TavoraData\restaurant-test"
```

Use a NEW directory (or previously created CLEAN profile). Do not point at a demo or production database. The generated tenant ID, outlet ID, owner username and password are in `OPS_DEMO_LOCAL.json` within the selected data directory. Keep this file private. Open Back Office and enter credentials manually; quick-login is intentionally disabled. `OFFLINE_MOBILE_LOCAL.json` records NOT_CONFIGURED, not a usable offline credential. The synthetic 14-day trial and existing entitlement policy still apply. Do not use real money or PII. Reopen with `--clean` or `--existing-data` using the exact same directory. Restart and cold restore preserve the clean profile and disable quick login. No new schema or paid dependencies.

Setup order: name and branding; category, supplier and area; tables; import menus and ingredients; register staff/device; create required recipes, purchase/receive stock and configure operations. Staff and devices must be created manually using existing admin pages. A read-only checklist is not an acceptance gate. Native offline inventory grants, stock opening, kitchen routing, tax setup, and all actual hardware still require explicit configuration/validation. Clean profile Customer Menu is read-only: no dedicated customer-service WAIT identity is provisioned. Staff-mediated orders are supported; a dedicated service identity setup workflow is not included. The existing demo retains customer self-ordering.

## Menu import
Back Office > Katalog > Impor menu CSV. UTF-8 including optional BOM, header `id,sku,name,categoryId,price,active`, up to 500 data rows and 200,000 characters. Exact IDs, integer rupiah prices, active true/false. Categories must exist (active items need active categories). Duplicate IDs/SKUs rejected; append-only preview never replaces existing items, images or modifier groups. Uploaded menu images are not automatically assigned. Validate, inspect rows, then publish a single new catalog version. Stale version is rejected; do not automatically retry unknown outcomes. **Structural catalog publications invalidate older recipe compatibility under existing rules, even for unchanged existing items. Stop live operations before publication and review/re-save required recipes before sales.** New menu recipes are not created by import. Test with synthetic data.

## Ingredient import
Back Office > Stok bahan > Impor bahan CSV. UTF-8, header `id,name,base,minimum`; <=100 data rows and 40,000 characters, base g/ml/each. Minimum integer in base units; name 3–200 characters. Preview is read-only. Server revalidates all rows and inserts within one transaction using existing inventory command audit and idempotency. On unknown response the in-page retry retains the same command ID; on refresh inspect stock before retry. Imported ingredients start with zero stock. Opening stock or cost is not fabricated; use existing authorized inventory flows.

## QR
Profil outlet > Link menu per meja: use the actual private listener URL, generate each QR and download SVG. QR includes URL only; pairing code remains separate. No physical phone/print claim, no batch printable label sheet, no proof of physical presence, no public Internet. Optional `--lan PRIVATE_IPV4` is for trusted private synthetic network only.

## Restore and gates
Keep EA88 and a verified cold backup before upgrading. `BACKUP_TAVORA.cmd snapshot/verify/restore` support clean metadata; restore into new directory, never run both copies simultaneously. Windows physical launcher, Android/iOS, printer, real LAN device testing, direct customer self-ordering in clean profile and production security remain open. Browser QA uses injected actual app assets and HTTP bridge. A staff-mediated synthetic first-sale HTTP test creates staff/devices, receives stock, saves a recipe, dispatches a ticket and verifies a single payment and inventory consumption. Physical workflow remains untested. See docs/qa_ea94/RESULTS.md.
