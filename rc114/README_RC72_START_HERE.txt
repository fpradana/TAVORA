TAVORA BETA 0.1 RC72 — Local delivery to POS integration
Use START_TAVORA_RC72.cmd or RUN_RC72_VALIDATION.cmd only; earlier package manifests describe older snapshots.
Default validation: targeted API/SQLite and package/source checks. --full runs all registered application files. --browser adds three direct browser scenarios. Python 3 / Playwright needed for browser; Node 22.13+ (22.x) or Node 26.x web runtime. Current local verification uses Node 22.16. Windows Node 26 validation and independent UAT remain pending.
Delivery simulator is disabled by default. Read release/rc72/DELIVERY_POS.md and release/rc66/DELIVERY_API.md (historical) for synthetic-only setup. No provider payment verified; no actual provider connection. Commercial HOLD.
