# EA306 — acceptance and stabilization candidate

Feature scope remains EA300. This package changes launch validation and test/handoff tooling, not business scope. EA306 is a candidate, not a signed release and not a claim of independent UAT.

## Stabilization batch
- EA301: verified frozen EA300 source before edits; reviewed launch and backup boundaries.
- EA302: launch preflight now rejects unreadable, malformed, status-incompatible and scope-mismatched local credentials before startup. The output is a sanitized boolean and generic message; data is not repaired, overwritten or reset. The lower-level data inventory remains structural only. SQLite contents are not certified by launch preflight.
- EA303: automated HTTP workflow on temporary synthetic demo: manual role logins, open shift, order acceptance, kitchen transitions, service, settlement replay, receipt, shift closing, maker/checker handover; same scenario crosses cold snapshot, restore, old session revocation, fresh login and checks of receipts and financial report. Existing clean/demo fixture updated to reflect valid metadata, not weaker assertions.
- EA304: reran restaurant profile cold backup smoke; exact menu and 136 seeded settlements preserved. Landing HTTP + Chromium rendering checked; direct browser networking remains unavailable.
- EA305: disposable host QA command and clean UAT handoff; no tester results manufactured.
- EA306: package/QA consolidation. See `qa_ea306/RESULTS.md` for actual executed checks and limitations.

## Pilot host instructions
1. Verify the fresh distribution with `VERIFY_TAVORA.cmd` (expected MATCH), on Windows use Node.js 22.x >=22.13. Do not overwrite another installation or copy an existing database into source. File verification proves consistency with the bundled manifest, not authenticity.
2. Optionally run `RUN_PILOT_QA.cmd` (uses temporary synthetic directories, no existing tester data). This is a local automated diagnostic, not acceptance. If it fails, record the failing test name and sanitized error only. Do not send token-bearing logs or local credential files.
3. Run `START_PILOT.cmd` and open the loopback URL. Follow `EA300_PILOT_FREEZE.md` for role workflow, local credentials and restrictions. Feature baseline label EA300 is intentionally retained in the landing; this package is EA306.
4. Copy `EA306_PILOT_UAT.csv` outside the source tree before editing. Execute and record actual independent UAT with date, reviewer, environment, expected/actual, severity and sanitized evidence. Required localhost scope: 60 of 66 cases, with only P11/P12/P13/P16/P43/P51 outside this proposed scope. These six remain NOT_RUN unless tested; any reported failure/blocker must be investigated. No automatic waiver of formal baseline 186.
5. Run `node scripts/ea300-pilot-review.mjs --local-web-only <tester-copy.csv>` on the copy (same scenario definitions as EA300). HOLD means unresolved or reported failure; READY_FOR_HUMAN_REVIEW is structural only. Record go/no-go separately; P41 remains required. Never use this review output alone to authorize release.
6. If a test needs recovery, stop the server normally first, snapshot and verify into a fresh directory, restore only into another fresh directory, then perform smoke checks on that copy. Do not delete locks or restore over data.

## Decision boundary
Allowed evaluation proposal: trusted local host, synthetic data, localhost only. No real payments, real restaurant records, public/LAN deployment, physical printer, native builds or production authorization. Automated Linux/API checks cannot substitute for independent Windows/browser acceptance. Stop new feature work; fix only demonstrated defects and UAT blockers. Production remains NO_GO.
