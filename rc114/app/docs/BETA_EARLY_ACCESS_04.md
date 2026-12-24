# Early Access 04 — Restaurant-first Customer Experience

Scope: replace the EA03 customer HTML, CSS and configurator; preserve the EA03 API, database, images, business logic and loopback-only deployment. This is a synthetic demonstration, not production. The invented demo restaurant branding Dapur TAVORA, editorial banner, descriptions and palette are design choices, not real restaurant content. Descriptions apply only to the matching demo ID/name. The generated food imagery is illustrative, not a representation of an actual restaurant's dishes.

## Try it
Stop the old server. Extract into a new directory. Run `.\RUN_BETA_LOCAL.cmd` from PowerShell, then visit `http://127.0.0.1:4310/customer`. Use a fresh database for six seeded items or follow existing backup/restore guidance for old data. No automatic database update or reset. Node 22.16 was tested here; Windows/Node 26 remains unverified.

## Changes
- Restaurant-first masthead and editorial hero; compact horizontal menu rows, category navigation, search and visible prices.
- Mobile one-column menu, desktop two-column menu plus sticky summary; header cart count and fixed mobile cart shortcut.
- Native dialog for item configuration: picture, optional description, variant/add-on selection, quantity, live line price, close/Escape, confirmation. Cancel leaves cart intact. Storage failure leaves dialog open and rolls back cart.
- Table and guest selection moved to checkout summary. Existing server validation, recovery reference and storage semantics retained.
- Local photo and placeholder handling from EA03 retained. No network assets added.

## Evidence
- Critical regression: 67/67, exit 0. Initial run failed on an obsolete UI text assertion, updated to assert the new heading and dialog; full critical run repeated.
- Customer Chromium: 3/3 scenario groups, exit 0. Real HTTP/SQLite bridge; browser-local storage and routing are simulated by the harness. Desktop/mobile, all six images, category/search, failed photo fallback, mobile dialog overflow, Escape cancellation, storage failure, cart calculation, guest validation, lost response and replay.
- Screenshots in docs/screenshots_ea04. The bridge substitutes locally served image bytes as data URLs because direct localhost browser access is unavailable in this environment.
- No new API or financial changes. Full regression, browser direct-network, Windows smoke, Android/iOS, LAN customer QR and physical printing not tested. Other workspaces unchanged. Do not use real customer/financial data or expose publicly.
