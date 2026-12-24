# EA53–EA58 | Hospitality visual refinement

Baseline: EA52 distributed ZIP, extracted into a new work directory. A single release. No new dependency, generated food assets, payment rules, database schema or native code. No changes to LAN isolation. Existing image/photo/placeholder behavior retained.

## Decisions
- Customer: editorial serif headline, warm paper background, forest-green actions, muted neutral card borders. Existing food assets reused. New grid/list controls are native buttons with explicit aria-pressed states and a sessionStorage preference separate from the cart. Search, sorting and cart state do not change when switching view. If storage fails, view works for this page.
- Back Office: owner-scoped warm neutral canvas, dark forest navigation, more deliberate heading, table and metric hierarchy. Retain existing routing, table sorting, drawers, role restrictions and filters. Sidebar scroll containment desktop only.
- Operations: distinguish transactional UI using higher-contrast working surfaces, denser cards, visible primary actions and explicit ticket age emphasis. Keep status text; do not rely on color alone. No changes to checkout arithmetic or commands. CSS screen-only; print styles unchanged.
- Cross-workspace: keep responsive controls, focus indication and reduced-motion behavior. No new animation library; motion limited to reversible interaction feedback. Visual treatment is an incremental CSS redesign, not a full information-architecture overhaul.

## Host acceptance
- Extract new folder, verify manifest, back up data before --existing-data upgrade. Synthetic network only. Windows CMD, phone LAN, printer, Android and iOS gates separate.
- Customer: toggle grid/list, switch category, search, sort, add/edit item, inspect photo and placeholder. Check mobile at 320/390 and tablet/desktop. Verify selection survives refresh within same tab.
- Owner: check sidebar scroll/collapse, dashboard period and exports, stock table filters, catalog and detail drawer. Check mobile navigation.
- Ops: check cashier order, tender validation, kitchen age filter, receipt filter continuity, no duplicate settlement. Check 1024 tablet and 390 mobile. Verify receipt print separately on host.
- Results are recorded in docs/qa_ea58; browser harness uses injected assets and HTTP bridge, not direct navigation or device acceptance.
