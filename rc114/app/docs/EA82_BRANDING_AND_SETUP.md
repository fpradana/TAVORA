# EA77–EA82 — Restaurant identity and guided setup
Baseline: EA76. Single consolidated distribution, not six separately published builds.

| Workstream | Implementation |
|---|---|
| EA77 | Per-outlet branding storage, authenticated owner/manager editing, strict payload validation, optimistic version, immutable command replay, audit rollback. |
| EA78 | Four curated menu palettes (Forest, Clay, Navy, Plum), 1–3 character uppercase alphanumeric monogram, customer tagline up to 100 characters, restaurant name in branded header and footer. |
| EA79 | Guided setup links from Outlet Profile to branding, catalog, stock, users and devices. A manual checklist, not a provisioning wizard or automatic readiness assessment. |
| EA80 | Operational configuration stays read-only; tested branding persistence across restart and complete cold backup/restore. |
| EA81 | Live palette/monogram/tagline preview, field validation, responsive customer and administration pages, keyboard-accessible setup links. |
| EA82 | Automated regression, HTTP bridge browser scenarios, distribution manifest. |

## Getting started
Back Office > Administrasi > Profil outlet: set the display name. Follow Persiapan restoran links. Back Office > Administrasi > Branding menu: select a palette, enter a 1–3 character monogram and a tagline, then save. Open Customer Menu in a new tab or reload it. Changes apply to the active outlet only, including LAN menu responses. Prior outlets without a custom record keep the EA76 public menu behavior. Uploaded logo artwork, arbitrary HEX, custom images for the hero, full setup wizard, and production provisioning are not included. Colors are controlled CSS presets, not user-injected CSS. The name and branding have separate optimistic versions. A stale editor must reload rather than resubmit an old version. The first branding edit creates an additive SQLite row; prior schemas are not overwritten. Keep a backup before upgrade. Catalog version and menu/recipe pricing do not change when branding is saved.

## Verification scope
See docs/qa_ea82 for measured tests and screenshots. Browser QA injects actual application assets and bridges HTTP to the running synthetic backend; it is not direct-network or device acceptance. Windows host, Android APK/SDK/JDK/lockfile, iOS, real LAN phone, physical printers and production remain open. No new paid dependencies. Existing cold backup constraints and offline restore warnings in EA76 apply.
