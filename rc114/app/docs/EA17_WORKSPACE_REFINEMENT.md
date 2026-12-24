# EA17 — Workspace refinement
Baseline EA16. Changed six application files: owner app/style, ops app/style,
customer HTML/style. No DB schema, backend, catalog, credentials, or launcher changes.
Customer: restaurant masthead, existing rice artwork, readable dine-in tag,
catalog hierarchy, responsive search. Cashier: search by table name and filtered
count, unchanged full outstanding total. Inventory: read-only detail drawer;
on open, scoped existing movements API is queried and filtered by ingredient ID.
History is limited to latest 200 outlet movements, not complete ingredient history.
Balance is a list snapshot; no automatic refresh in drawer. Error retry, keyboard
Escape and focus restoration. The new action column also appears in generic table CSV.
No external image upload, custom fonts, full individual workspace redesign or native APK.
Final tests: 73 critical Node tests (exit 0); five live workspace browser scenarios
(exit 0) and four customer browser scenarios (exit 0). Browser via injected assets and
HTTP bridge, not direct network. Customer screenshots use basic six-menu fixture
from actual local beta provisioning, not live 10-menu profile. Existing live demo intact.
Full regression, Windows, device testing and physical printer not rerun.
Python startup emitted unrelated spreadsheet warmup diagnostic; tests exited 0.
