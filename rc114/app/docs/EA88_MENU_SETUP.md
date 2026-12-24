# EA83–EA88 — Restaurant menu configuration and table entry
Baseline EA82. One consolidated source package, no independently shipped EA83–EA87 versions.

| Workstream | Result |
|---|---|
| EA83 | Custom raster logo via the existing local Image Studio, normalized WebP, staged upload followed by explicit publication. |
| EA84 | Per-outlet grid/list default, logo removal, monogram fallback, customer override respected for current browser session. |
| EA85 | Data-backed setup checklist for branding, active catalog, tables, staff and devices with links to relevant workspaces. Not a full provisioning wizard. |
| EA86 | Private HTTP LAN table link and local QR matrix generator, table selection retained through pairing; no pairing code in QR. |
| EA87 | Owner/manager authorization, version checks, immutable replay, audit, historical schema fixture compatibility and backup restore. Operational settings remain read-only. |
| EA88 | Consolidation, regression and package integrity. |

## Logo and menu preferences
Back Office > Administrasi > Branding menu. Edit palette, monogram and tagline as before. Under Logo & tampilan awal, choose PNG/JPEG/WebP up to 8 MB and click Proses logo. This reuses the existing Image Studio raster engine, so Python/Pillow (SETUP_IMAGE_STUDIO.cmd) is required for uploads; AI removal is not required. Then save menu preferences. To remove, choose Gunakan monogram and save. Unpublished assets remain in the media library, subject to its existing quotas; removal does not delete historical assets. Public logo URL resolves only the selected normalized asset from the active beta outlet. Preferences are separately versioned; reload on conflict. Menu catalog versions, prices, taxes, recipes and settlement are unchanged. No arbitrary external logo URL, raw SVG upload, image deletion or custom CSS.

## Setup and QR
Back Office > Administrasi > Profil outlet: basic indicators show whether data exists, not whether it is operationally correct. Follow the linked modules and verify data manually. Start the trusted synthetic LAN listener using START_TAVORA.cmd --lan PRIVATE_IPV4. Enter the customer listener origin (e.g. http://192.168.1.10:4311) in Link menu per meja, click Buat link meja then Buat QR for each table. Use the rendered QR for pilot testing; no actual label printing or physical phone scanning verified. QR encoding is local using vendored QRCode source (see packages/vendor/ea88-qr/NOTICE.txt). No external QR services or paid dependencies. Codes contain only a URL, never the access code or a staff credential. Pairing is still required; table links preselect a table but do not authenticate physical presence or bind the order to a table. An existing cart/pending/receipt is prioritized over incoming table links. The existing LAN protocol remains HTTP without TLS, for trusted synthetic networks only. If the server address changes, regenerate QR codes. No real-money or public Internet use.

## Release gates
Windows physical host, Android APK/iOS, native and physical printer, physical phone LAN acceptance, production security remain open. Browser verification uses actual app assets and a synthetic HTTP bridge, not direct-network device acceptance. Keep EA82 and a verified cold backup until EA88 is tested. See docs/qa_ea88/RESULTS.md.
