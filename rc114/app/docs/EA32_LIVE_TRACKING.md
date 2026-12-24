# EA32 — Live order tracking & beta consolidation

Base: EA31 Catalog Navigation. This increment is targeted, not a total visual overhaul.

- Customer status section has distinct table, amount and reference fields, progress and connection feedback; mobile header routes to order status instead of empty cart after submission.
- Confirmed nonterminal customer orders refresh via GET every 10 seconds only while visible; failed reads retain last confirmed snapshot. No automatic POST or replay. Uncertain submission remains manual recovery. Terminal status stops automatic requests; switching to a new order invalidates late responses. Storage write failures retain previous receipt.
- Cashier bill search now uses same focus/cursor preservation during 5-second polling as KDS. Focused action controls still pause refresh.
- No changes to schemas, API or financial calculations.

## Important known gap
The browser integration test that first uploads a photo and publishes the catalog exposes an existing catalog/recipe coupling: accepting a new order fails with RECIPE_CATALOG_STALE after the catalog version increments even when only image metadata changed. The correct existing authorized recipe publication endpoint can refresh the selected recipe version; the test verifies the rejection and then uses this path. No automatic bypass is introduced. This requires product-level resolution before a commercial release. The demo with unmodified catalog is unaffected. Do not assume image editing followed by ordering works without refreshing recipes.

## QA
See QA_EA32_*.log. Chromium uses injected assets and HTTP bridge with real synthetic server/SQLite, not direct network. Windows, native APK, physical printer, AI inference and full regression not verified in this increment.

Final logs: critical 74/74, Image Studio 3/3, customer browser 12/12, workspace browser 8/8. All four processes exited 0. The initial customer run exposed the stale-recipe gate; final run proves that rejection and republishing via authorized API before completing the order. No full suite claimed.
