# TAVORA CP36–CP38 — Web–Mobile Parity Matrix

- **Branch:** `work/cp36-cp40-ui-sync`
- **Base WIP HEAD:** `467b7a72bceb5f2bd017c96e69838a588117b817` (on top of CP35.1 `992974ce0822ce5b1d5b9cd77ef125ec2ffc4d5c`)
- **Web References:** `rc114/app/apps/unified-lab/customer.css` (EA25/EA32), `rc114/app/apps/ops-lab/style.css` (EA11/EA15/EA24/EA25), `rc114/app/apps/owner-lab/style.css` (EA12/EA15/EA19)
- **Preserved ChatGPT WIP commits:** `f799bd3`, `938f6dc`, `4fc3f94`, `cf2f9b3`, `467b7a7`
- **Visual rendering status:** Native Android/iOS emulator screenshots **`NOT_RUN`** (no emulator / `node_modules` installed locally). Do not claim native device PASS from source checks or browser-only evidence.

## Design Token & Component Parity

| Dimension | Web Reference (RC114) | Mobile (`design-system.tsx` / `sim-*.tsx`) | Status |
| :--- | :--- | :--- | :--- |
| Customer palette | `#F8F7F3` canvas, `#233D32` hero, `#294A39` primary, `#B74330` accent | `webTokens.customer` exact match | PASS (source) |
| Ops/POS palette | `#F5F6F4` canvas, `#202829` chrome, `#243B34` primary KPI, `#BD462F` inbox, `#537E6D` bills | `webTokens.ops` exact match | PASS (source) |
| KDS palette | `#182325` canvas, `#253335` queued, `#302E28` prep, `#FDFDF9` ticket paper, `#678F8C`/`#D2A34A` bars | `webTokens.kds` exact match | PASS (source) |
| Owner palette | `#F5F5F1` canvas, `#203D35` hero, `#537E6D` bar, `#E6EBE7` track | `webTokens.owner` exact match | PASS (source) |
| Numeric typography | `font-variant-numeric: tabular-nums` on money, counts, timers | `tabular-nums` applied on money/timers/charts | PASS (source) |
| Icons (no emojis) | SVG/CSS marks, no emoji UI chrome | `CartBagIcon` (`4fc3f94`) + new native geometric `SearchIcon` replacing `⌕` glyphs | PASS (source) |
| Shared tabs | ≥44px targets, selected state, accessible label | `SegmentedTabs` `minHeight: 48`, `minWidth: 0`, `flexShrink: 1`, `accessibilityLabel` (`467b7a7`) | PASS (source) |

## Six-Role Workspace Parity & CP37–CP38 Changes

| Role | Web Reference | CP37 / CP38 Refinements Applied | Guards Preserved | Rendering QA |
| :--- | :--- | :--- | :--- | :--- |
| **Customer** (`sim-customer.tsx`) | `customer.css` EA25/EA32 | `SearchIcon` + `accessibilityLabel` + 44×44 clear button; category pills `accessibilityRole="button"` + `accessibilityState={{ selected }}`; quick-add `+` upgraded 38→44 dp; preserved `f799bd3` & `4fc3f94` | Session isolation, cart idempotency | `NOT_RUN` |
| **Waiter** (`sim-waiter.tsx`) | `ops-lab` EA11 `Denah Meja` | Floor filter pills `minHeight: 44` + `accessibilityState`; refined top-down `TableGraphic` rim/proportion for 2/4/6 seats; table tile `accessibilityLabel` + `accessibilityHint` | Exact capacities & operational statuses | `NOT_RUN` |
| **Kitchen** (`sim-kitchen.tsx`) | `ops-lab` EA15 KDS | Checkbox `accessibilityLabel`; item rows & CTAs upgraded to `minHeight: 48`; CTA `accessibilityLabel`; preserved `cf2f9b3` readiness labels | `KITCHEN_ITEMS_INCOMPLETE`, persisted timer | `NOT_RUN` |
| **Cashier** (`sim-cashier.tsx`) | `ops-lab` EA11/EA15 POS | `SearchIcon` + `accessibilityLabel`; category pills `minHeight: 44` + `accessibilityState` + `showsHorizontalScrollIndicator` | Exact integer IDR, `VOID_REQUIRES_APPROVAL` | `NOT_RUN` |
| **Manager** (`sim-manager.tsx`) | `owner-lab` EA12/EA15 | Stale approval pill explicitly reads `Kedaluwarsa` (`danger` tone) with wrapped title flex; disabled `Setujui` guard retained | Anti-self-approval, stale snapshot guard | `NOT_RUN` |
| **Owner** (`sim-owner.tsx`) | `owner-lab` EA15/EA19 | KPI cards wrap cleanly at 320 dp (`flexWrap: 'wrap'`, `minWidth: 136`); shift chart `accessibilityRole="image"` + descriptive label; preserved `938f6dc` zero-value bars | Exact values, zero-value semantics, full SQL history | `NOT_RUN` |

## Responsive & Accessibility Matrix (CP38)

- **Source-verified constraints:** `minHeight >= 44` dp on category/filter/clear/quick-add controls; `minHeight >= 48` dp on `SegmentedTabs` and Kitchen KDS item rows & CTAs; `SafeAreaInsets` / `SafeBottomSpacer` / `StickyFooter` retained; `flexWrap` on narrow Owner KPI rows.
- **Unverified viewports (require emulator / physical device):** 320, 360, 390, 768, 1024 dp screenshots, Android status/nav bar overlays, keyboard-over-modal behavior, large font scaling, portrait & tablet landscape — all **`NOT_RUN`**.
- **Commercial:** `HOLD` · **Production:** `NO_GO`.
