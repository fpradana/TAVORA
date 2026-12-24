# EA106 — Guided operational setup and receipt preferences

Scope: EA100 successor; synthetic local web closed pilot. No production or native readiness claim.

## EA101 — Stock preparation
Owner/manager opens `/owner/stock/opening` from Stok bahan. Reads existing authorized inventory endpoints (stock, suppliers, purchases), displays zero/positive balances and incomplete PO. Links to import, supplier, purchase, receiving and recipe workflows. No direct stock mutation; existing maker/checker, cost ledger and version checks remain in charge. Existing owned inventory with historical acquisition cost requires a separate opening-balance migration, **not** a fictional PO. Truncated source lists are identified; metrics refer to loaded records.

## EA102 — Receipt presentation
Operations `/ops/receipts/<id>` loads existing device/actor-scoped immutable receipt. Heading up to 60 chars, optional footer up to 100 chars, 58/80 mm layout; preview uses text nodes, rejects HTML-like/control/bidi characters before save. Browser-local preference key is tenant/outlet/user/device scoped. No credential or settlement persisted by this feature. Reset removes preference. Mandatory synthetic and refund snapshot notices remain. Preferences are not authenticated restaurant identity or shared owner configuration. Printer dialog and physical output are not verified. Browser storage failure leaves unsaved preview available.

## EA103–EA104 — Setup checks and UI refinement
The outlet profile displays separate operational checks for cashier, waiter, kitchen, terminal, waiter device, KDS, positive inventory and recorded recipes. Customer service accounts/devices are excluded by their provisioned names. These are existence indicators, not complete authorization, recipe version or capacity checks; no mutable tax/service/stock-policy settings. Receipt preview and controls align side-by-side on desktop; mobile stacks. No full provisioning wizard or legacy opening balances.

## EA105–EA106 — QA and packaging
See `qa_ea106/RESULTS.md` for actual QA results and `EA106_RELEASE_GATES.csv` for remaining gates. The manifest verifies byte integrity, not a digital signature. Browser QA uses Chromium with injected assets and HTTP bridge to actual synthetic backend. Windows/Android/iOS/printer/phone LAN remain unverified. EA100 functionality and data schema unchanged.
