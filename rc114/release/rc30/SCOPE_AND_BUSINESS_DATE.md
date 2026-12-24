# RC30 scope and release decision (proposed, not approved)

The existing application bytes are FIX1. RC25–RC30 add focused verification and release engineering only. No new product features or financial behavior changes. Original acceptance rows remain NOT_RUN.

## RC25 / RC28 scope gap
- Table reservation (2 P1 criteria), production batch (3 P2 criteria), external delivery integration (3 P2 criteria): proposed deferral from synthetic localhost-only pilot, not waived for commercial or full PRD release. A separate scope approval is required.
- Recipe authorization: targeted integrated HTTP mutation verification now available. Seven unauthorized actors including unauthenticated request rejected with unchanged recipe, stock, command and audit records; authorized owner control succeeds. This is not independent acceptance.
- Kitchen: exact server-side stale revision, command replay, and terminal void verified. Native client delta ordering is not verified.

## RC27 confirmed P0 finance gap (QA-X-022)
The isolated diagnostic sets an outlet cutoff to 240 minutes, uses a controlled clock, posts two actual settled synthetic orders at 03:59 and 04:00 Asia/Jakarta on 2026-12-10 and reads the finance sales-trend endpoint. Actual: one calendar bucket dated Dec 10, containing both sales. Expected for configured cutoff: Dec 9 and Dec 10 separately. Original UTC timestamps in the journal remain correct. The diagnostic is successful when it reproduces the known gap; it must never count as acceptance PASS.

Current finance sales-trend uses a fixed Jakarta midnight offset, while period closing uses UTC calendar month. Fixing only the chart could introduce discrepancies across journal, closed periods, daily/shift reports and refund attribution. RC30 deliberately leaves existing behavior unchanged pending an explicit accounting policy and integrated change.

### Proposed remediation requirements
1. Define outlet IANA timezone, cutoff range, business-date derivation and UTC trace; validate changes and version them.
2. Define effective-date behavior for historical postings, opening balances, settlement, refund, supplier and ledger records. Do not silently relabel closed historical periods.
3. Use consistent date ranges for reports and exports; preserve monetary totals and ledger balance. Include timezone/DST tests if non-Jakarta zones supported.
4. Migrate a disposable backed-up profile and validate restart, old reports, cutoff boundaries, period close, reversals, and UI. Update source manifests and rerun full Windows Node 26 regression and browser acceptance on changed source.

## RC29 / RC30 decision
HOLD commercial use and any real-money operations; HOLD external/public pilot deployment. Local synthetic internal demo candidate only, conditional on Windows distribution validation. Independent pilot UAT 0/66; formal acceptance 0/186; Windows distribution and RC12/RC15 browser extras remain pending; hardware/LAN/native gates remain separate. 177/186 have related positive evidence (not all exact acceptance criteria); nine do not. A diagnostic failure is not fixed by deferral. Do not automatically mark any acceptance PASS.
