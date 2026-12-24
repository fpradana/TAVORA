# EA196 — Management work queue

## Implementation scope
- EA191: inspected shared table, inventory, catalog, approval queue, and dashboard data scope in EA190. Found no pagination, loss of stock header sort when filtering, catalog view reset and approval sections without overview. Landing page carried an obsolete version label.
- EA192: opt-in local paging for standalone searchable tables containing more than 25 loaded rows. All rows default; 25/50/100 options. Search tokenizes whitespace, page resets on filter/sort, clamps on empty. CSV exports all loaded matches, not current page. Existing server limits remain. No new endpoints.
- EA193: six existing approval categories in unified mode; type, maker and empty-group filters. Counts are loaded items, not guaranteed approval eligibility. Existing review links and backend permissions unchanged; bank read errors remain visible outside filters. No bulk approval.
- EA194: preserve stock header sorting across filter/search; explicit reset or alternative sort clears it. Catalog search spans name, SKU and category tokens. Gallery/table choice stored locally by tenant/outlet/user, not synchronized.
- EA195: responsive queue, clear data scope, version labels aligned. Dashboard redesign not attempted; no new performance benchmark.
- EA196: targeted browser QA and Node regression, package integrity and release gates. Not product-wide design acceptance.

## Rollback
Stop server and create cold backup before upgrade. EA196 adds no schema or ledger change. Retain EA190 and pre-upgrade snapshot. Never overwrite a live database with a ZIP.

## Scope boundaries
Synthetic web pilot. No new paid dependencies. No physical printer, Android/iOS, Windows or independent UAT verification. Existing direct navigation blocker remains; Chromium QA bridges HTTP into actual synthetic backend.
