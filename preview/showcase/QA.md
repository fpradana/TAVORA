# TAVORA Showcase — QA Checkpoint

## Scope and safety
- [x] Standalone static HTML/CSS/JS under `preview/showcase/`.
- [x] Uses synthetic demonstration values only.
- [x] No production API, database, payment, or customer-data integration.
- [x] Kept separate from native app source, production branch, and RC114 baseline.

## Static checks
- [x] HTML document shell and viewport metadata present.
- [x] Three primary screens present: Menu Resto, Back Office, Ops.
- [x] Responsive breakpoints for tablet and mobile present.
- [x] Inline JavaScript parses successfully with the V8 parser.
- [x] Menu search and category filters are wired.
- [x] Customer cart supports quantity changes and validates table selection.
- [x] Cashier supports menu filtering, item quantity changes, and table selection.
- [x] Both customer and cashier flows show a printable simulated order confirmation.
- [x] Back Office finance screen exports its displayed illustrative ledger as CSV.

## Browser acceptance still pending
- [ ] Verify desktop layout in a real browser.
- [ ] Verify mobile layout at narrow viewport widths.
- [ ] Verify print dialog output for the simulated receipt.
- [ ] Replace food emoji placeholders with approved food photography before external sales demos.
- [ ] Connect a public preview deployment and run end-to-end acceptance.

## Deployment blocker
Vercel returned `Deployment rate limited — retry in 24 hours` for the linked showcase project and the existing `tavora-web-preview` project. This is a platform quota restriction, not a build failure. Do not merge this preview PR or change production settings to work around it.
