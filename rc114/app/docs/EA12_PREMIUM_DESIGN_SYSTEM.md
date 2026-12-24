# EA12 — Workspace design system & finance refinement

## Run on Windows
Stop the previous server, extract the full package to a new folder, then in PowerShell in `tavora_dev_0924` run ` .\RUN_BETA_COMMERCIAL_DEMO.cmd` (without the leading space). Open http://127.0.0.1:4310/beta. Uses the existing isolated commercial demo setup and role selection. For existing data use the prior backup/update instructions; no automatic reseeding or migration was introduced. Local synthetic testing only.

## Implemented
- Native inline SVG navigation icons (no third-party assets/network) for the web owner and ops shells. Shared charcoal/coral palette, more consistent form focus and invalid styles, table headers, numeric typography and reduced-motion styles. Screen-only CSS changes preserve print media.
- Finance expenses and refund pages: summaries by status calculated from loaded response rows, counts, status dropdown composed with existing text search and sorting. Export still uses the filtered visible rows. The summary is for the loaded dataset, not a claim about all records; truncation is explicitly disclosed. Pending/rejected/paid/refund distinctions use existing server statuses. No additional payment or journal mutation.
- Customer menu and beta home: minor interaction styling only; EA06 product-led structure unchanged.

## Evidence and limits
`EA12_CRITICAL_QA.log`: 71/71 PASS, exit 0 (Node 22.16.0). `EA12_BROWSER_QA.log`: 5/5 PASS, exit 0, actual HTTP/SQLite via injected HTTP bridge. This validates expense totals (210000 paid, 45000 pending), combined status/search filters, refund 10000 and credit-note route, mobile width at 390 px, dashboard, and ops order estimate. Screenshots in `screenshots_ea12`. Export uses existing visible rows code; actual CSV download not specifically tested this increment. No fresh full regression, Windows Node 26, direct-network browser, native APK, physical printer, customer UI interaction regression or all formal acceptance tests. No new menu assets, upload UI, custom font, toast/skeleton/drawer implementation, or richer dataset. Existing database schema and business logic unchanged. Production NO-GO.
