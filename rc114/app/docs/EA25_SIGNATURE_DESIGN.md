# EA25 — Signature Design & Counter Refinement
Baseline EA24. Six presentation files changed; no database schema, API, financial logic, or image engine changes.

- Customer: compact horizontal scrollable categories with counts, product category labels, distinct category media surfaces, more prominent product actions, new masthead composition, and original-photo containment/fallback preserved. No new food assets or external fonts.
- Operations: tablet (841–1180px) defaults to compact navigation when no explicit preference has been saved. Existing expand/collapse preference is respected; accessible label remains available. At 980–1180px compact layout, catalog has three columns. Selected table is shown in table picker summary. Item menu and quantity sit side by side on wider screens. Order editor has an independently scrollable body and non-overlapping action footer on tablet/desktop. Existing validation, recovery, and submission remain unchanged.
- Kitchen/service: minor contrast, density, and ticket surface refinements. Back Office: minor gallery, dashboard, stock and financial surface refinements; not a dedicated redesign of every module.

QA: critical TAP 73/73, image API TAP 3/3, browser suites 16/16 (customer 3, order/finance 3, live service/finance 5, owner 5). Browser uses Chromium HTTP bridge with actual synthetic SQLite/backend; simulated navigation/storage, not direct-network or device acceptance. Additional assertions cover compact tablet nav, selected table summary, independent scroll and footer, and customer category labels/no shrink. Final screenshots are in docs/screenshots_ea25. Mixed photo is a synthetic upload.

Not verified: full regression, Windows smoke, Android/iOS builds, printer hardware, Rembg AI inference. No new font files, model weights, credentials or test DBs bundled. Local synthetic preview only. The existing image setup remains optional.
