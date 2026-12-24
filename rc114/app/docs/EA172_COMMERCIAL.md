# EA167–172 — targeted commercial refinement

## Scope
- EA167: shared screen-only semantic surface, border, type, focus, radius and easing tokens in owner stylesheet (also loaded by Operations).
- EA168: table header/selected sort contrast, subtle alternating row surfaces, density retained, narrow toolbars, keyboard-focusable horizontal overflow only when needed. ResizeObserver checks container and table dimensions. No query or export changes.
- EA169: Operations panels, headings, tender states, product focus, ticket actions and line wrapping aligned with shared tokens. Print styles untouched.
- EA170: opt-in CSS same-origin cross-document View Transition with 230 ms outgoing and 420 ms incoming, no navigation interception, no delayed POST; unsupported browser retains existing entrance. Reduced motion disables navigation opt-in and animations. Direct navigation blocked by environment, so real transition smoothness unverified. CSS parses in Chromium and reduced motion applied in bridge harness.
- EA171: targeted responsive and keyboard checks, local synchronous table-sort timing; not a comprehensive benchmark or accessibility audit.
- EA172: synthetic regression, source manifest, updated launch/landing version, acceptance matrix.

No database/schema, API, financial, native or dependency changes. UI work is incremental, not design freeze. Existing browser QA injects source and bridges requests to actual synthetic backend; session/storage and locks are mocked. The direct-navigation harness was attempted but Chromium returned ERR_BLOCKED_BY_ADMINISTRATOR. Preserve failure evidence. No claim of actual document transitions or full physical device acceptance.

Rollback: verified cold backup before upgrade, extract into new folder, keep EA166 source and pre-upgrade snapshot. Synthetic pilot only.
