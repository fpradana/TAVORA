# EA14 — Workspace interaction refinement

## Implemented
- Collapsible 72px desktop navigation rail in Owner and Ops; local browser preference, separate by workspace. Text labels are retained as accessible names and title tooltips. Owner search is reset on collapsing so hidden results cannot leave a confusing empty rail. Sidebar navigation scrolls separately from top controls. Operations has an explicit mobile navigation disclosure. Owner icons refined by module.
- Authorized payment-list detail drawer: read-only snapshot of a loaded settlement, with amount, ID, date, payment method, received amount and handover status, existing refund/handover route when applicable. Native dialog gives Escape close, focus restoration, and modal focus behavior. No new endpoints or change to refund rights; not a fresh refund balance.
- Loading skeletons for initial authenticated Owner/Ops route render, reduced motion supported. Existing errors and retry controls retained. Owner form submission shows pending label and aria-busy; command recovery remains unchanged.
- Customer cart confirmation shown only after local persistence succeeds. Export feedback describes rows prepared for download, not confirmed file saving. Ops recovery feedback appears only for persisted server ACK; authoritative recovery screen retained.
- No schema, API, seed, credentials, data-directory or transaction logic changes. Use the existing premium demo launcher. All previous source and docs preserved.

## Tests
Run `RUN_BETA_CRITICAL_QA.cmd` on Windows or equivalent Node command. Browser: `python tests/ea14-interaction-browser-qa.py` with Python Playwright and Chromium (CHROMIUM_PATH can override default); uses HTTP bridge and simulated browser storage/navigation on a temporary real premium-demo database. Logs `EA14_CRITICAL_QA.log` and `EA14_BROWSER_QA.log` report actual results. Browser covers persisted rail, payment drawer/focus, filtered export feedback (not actual file contents), mobile Ops navigation, and persisted cart toast. Skeleton timing, broad Ops workflows, actual printer, Windows/Node 26, native and full regression not repeated.

## Deferred
External image upload, extended drawer rollout, richer status fixtures, finance analytics, broad usability/a11y audit and physical device QA remain open. No claim of production readiness. Local synthetic preview only; do not expose on LAN or use real data.
