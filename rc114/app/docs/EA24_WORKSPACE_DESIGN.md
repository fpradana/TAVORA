# EA24 — Workspace Design
Baseline EA23. Four presentation files changed; no schema, API or transaction changes.

- Customer: shorter masthead, inline desktop search, uniform framed media, compact cards, clearer contrast. Transparent artwork is retained within a shared frame rather than protruding above the card. Original photos use contain, without crop; failed images still fall back to category placeholders.
- Ops order entry: collapsible visual table picker, adjacent table/guest fields, grouped line-item actions and subtotal/submit footer, desktop sticky order editor, no forced item scroll on desktop. Existing server validation and submission retained. Responsive layout and mixed-media treatment remain.
- KDS and service: elapsed time and status grouped, item section separated, improved summary contrast. Counts and timestamps retain existing server sources.
- Back Office: catalog gallery media stage, card typography, price and actions refined. Not a full redesign of every owner page.
- QA scripts copied from earlier release suites into EA24 evidence paths; additional assertions verify collapse/expand and visual table selection, sticky desktop editor, and non-cropped original photo. Browser tests use Chromium with HTTP bridge to actual local backend/SQLite, simulated navigation/storage, not physical-device acceptance. Screenshot mixed-photo fixture is synthetic. No font binaries, production credentials or test databases included.
- AI inference, manual mask editing, full regression, Windows, native builds and printer hardware are outside this increment.

Final QA: critical runner 73/73; separate image API 3/3; browser suites 16/16 (order/finance 3, live ops/refund/expense 5, owner 5, customer mixed-media 3). Logs and screenshots are included. These are focused regressions, not a full regression or production sign-off.
