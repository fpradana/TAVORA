# EA173–178 — Dashboard, form and hospitality refinement
Baseline: EA172. Targeted audit of dashboard, shared owner form, and public menu only; no claim of comprehensive visual audit or design freeze.

- EA173: inspect asset coverage, chart units, validation/focus, customer search and loading. Dashboard previously omitted bank and transfer clearing from asset composition despite their inclusion in ledger assets.
- EA174: display scoped bank balance when present and transfer clearing from reported asset account; clarify bar normalization; dynamic metric scale; compact responsive KPI hierarchy. No change to financial reporting API or journal.
- EA175: required-field summary, first invalid field focus, server field error focus, responsive form/fieldset and detail styling. Pending command behavior preserved. Custom forms and modal coverage remain partial.
- EA176: normalized customer item-name search (NFKC, whitespace, case), category focus keyed by stable ID, hospitality typography and menu card treatments. Search does not change price, cart, or order semantics.
- EA177: catalog loading placeholder, empty state, chart loading and retry, focus-visible styles. No simulated transactions. No new animation requirement beyond CSS transitions respecting reduced motion.
- EA178: full Node regression and targeted Chromium bridge QA. No new dependencies, schema, API or settlement logic. Browser tests are not real direct-document navigation, Windows, phone or printer acceptance.

## Upgrade
Stop prior instance, make verified cold backup, extract separately, verify manifest, use existing-data only on synthetic pilot data. Retain EA172 and the pre-upgrade backup for rollback. No new data migration in this batch.

## Remaining gates
Full screen-by-screen review, native app, real printer, LAN phone, production security, independent UAT, actual page transitions and device benchmarks. Dashboard is provisional, not an official financial statement. No production release.
