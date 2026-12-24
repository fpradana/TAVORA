# EA13 — Rich Content & Product Experience (local synthetic beta)

## Scope
- New opt-in `--premium-demo` / `RUN_BETA_PREMIUM_DEMO.cmd` initializes an isolated directory. Original local, rich and commercial launchers retain their previous datasets and behaviors. Never reseed existing data.
- Four new synthetic catalog products: Sate Ayam (42000), Ayam Geprek (38000), Es Kopi Susu (24000), Pisang Goreng (18000). Three categories, ten items, eight local WebP artwork assets, two placeholders. Four new AI-generated images cropped and processed to transparent WebP, no runtime internet.
- Additional ingredients, PO, receiving and recipes created via existing API. Seed 68 real synthetic paid orders over 14 WIB dates, using all ten products; gross 6094935, treasury 5874935 after 10000 refund and 210000 expenses; zero balance-sheet difference. Initial stock, original finance fixtures and offline setup through existing APIs. This is synthetic cash only, not operational performance.
- Unified back office menu editor offers local asset selector and responsive preview, including category placeholder. Publishing creates normal catalog version; role checks and optimistic version validation remain in existing service. Customer, Ops and Owner use same allowlisted asset paths. Legacy unknown image keys fall back; selecting placeholder explicitly writes null. No arbitrary image upload, no filesystem writes through web UI. Existing catalog version/stock/recipe constraints still apply.
- New history populates 7/14/30-day views; default dashboard remains 7 days, select 14 to see all. Gross before refunds as prior release. No new finance semantics.

## Evidence
- Node 22.16.0 critical regression 72/72, exit 0; `EA13_CRITICAL_QA.log`.
- Dedicated premium API test 1/1 (included in 72): 10 items, 8 assets, 14 days, 68 settlements, ledger, unauthorized publication, stale version, persistence/no reseed. `EA13_PREMIUM_QA.log`.
- Chromium 5/5 exit 0 via HTTP bridge (injected source and simulated navigation/storage; real backend HTTP and local image assets). `EA13_BROWSER_QA.log`. Screenshots `screenshots_ea13/`.
- Full regression, Windows Node 26, native build, physical printer and formal acceptance not repeated. No new schema. No arbitrary upload, toast/skeleton overhaul or independent UX audit. Release remains synthetic local beta only.
