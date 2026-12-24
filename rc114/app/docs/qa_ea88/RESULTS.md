# EA88 release evidence

Linux, Node v22.16.0. Synthetic data only.

- Full suite before final logo-specific framing refinement: critical 125/125, extended 942/942, media 4/4 (1,071/1,071).
- Four additional package-integrity tests passed separately. Total distinct Node tests executed successfully across the batch: 1,075. Focused tests overlap the full suite and are not counted twice.
- After the last UI and logo raster changes: six focused tests (menu setup, QR and integrity) and media regression 4/4 passed. Full extended suite not repeated after the final isolated raster/UI change.
- Chromium HTTP-bridge scenarios: 6/6 in final run. Includes local normalized logo upload and save, actual logo natural width, persisted layout, responsive customer rendering, setup and QR matrix, branding validation. Initial browser run failed on harness load timeout; route bridge and wait behavior corrected, rerun passed.
- Historical migration and backup/restore, authorization, LAN code pairing, published logo access and immutable command replay tested.
- Independent OpenCV QR decode matched the generated URL (see qr-decode.log). No physical scan or printer test.
- Device acceptance not run: Windows, physical phone LAN, Android APK, iOS, printers. No production claim. Setup is data-backed checklist, not full provisioning wizard.

Screenshots in visual/ were produced by actual application assets and synthetic backend via HTTP bridge. No actual restaurant data. Logo shown is a generated QA fixture. See EA88_MENU_SETUP.md for scope.
