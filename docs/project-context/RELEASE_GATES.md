# Release gates

Authority: `rc114/README_RC114_START_HERE.txt`, `rc114/release/rc114/RELEASE_REVIEW.md`, `rc114/app/docs/EA300_PILOT_FREEZE.md`, `rc114/app/docs/EA312_RELEASE_HANDOFF.md`, `rc114/app/docs/RELEASE_GATES_091.md`.

## Current decision
- **Commercial release gate:** `HOLD` (`release_authorized: false`)
- **Production release:** `NO_GO`
- **Local synthetic web pilot candidate:** Ready for defect-fix checkpoint and supervised evaluation only — not operational/commercial use.

## Open release blockers
| Gate | Status | Requirement to clear |
|---|---|---|
| QA browser suite defects | `OPEN` | Fix `RC42`/`RC48` (`beta: true`) and `RC66` (submit button locator) on a working branch and re-run RC96 full suite cleanly (with 20+ min runner budget or split browser pass). |
| Mobile TS & Expo baseline | `OPEN` | Fix 4 strict TS errors in `apps/mobile` (`waiter.tsx`, `unified-ui.tsx`), align/lock 5 Expo 58 versions, and address `@noble/hashes/crypto.js` warning. |
| Android APK build gate | `BLOCKED` | Generate verified `package-lock.json` for isolated mobile stage, install Android SDK Platform 37 + JDK 17 (cloud VM currently has SDK 34/35/36 + JDK 21), build both APKs (`offline` & `shared`), verify hashes. |
| Windows host acceptance | `NOT_RUN` | Run `RUN_FINAL_QA_RC114.cmd` and `START_PILOT.cmd` on physical Windows (Node 26 target in `rc102_closeout.py` / supported Node 22.13+). |
| Independent web UAT | `NOT_RUN` (0/66) | Execute 60 required localhost cases from external copy of `PILOT_TESTER_COPY.csv` (`P11/P12/P13/P16/P43/P51` excluded only for proposed localhost scope; `P15` browser print & `P41` human decision required). Review with `ea300-pilot-review.mjs` (structural only). |
| Formal PRD acceptance | `NOT_RUN` (0/186) | Execute exact actions/expected outcomes in `formal_acceptance_186.csv` with tester, date, env, and SHA-256 evidence. |
| Physical hardware & LAN | `NOT_RUN` | Real USB/BT/LAN thermal printers, cash drawers, separate LAN devices, WAN/LAN partition & offline recovery, real Android/iOS hardware (14 offline + 38 shared scenarios). |
| Production backend / PG parity | `OPEN` | Port/implement operational POS, KDS, shift, inventory, finance, reservation, production, and delivery schemas & APIs on NestJS/Prisma/PostgreSQL beyond the 11 verified foundation RLS tables. |
| Security, privacy & accounting | `NOT_RUN` | Independent penetration test, production key management/rotation/attestation, UU PDP retention/purge review, real PSP/QRIS certification, accounting policy sign-off (incl. populated-outlet business-date cutover). |
| Install/upgrade & endurance | `PARTIAL` | Clean installer/upgrade tests, multi-hour load/endurance SLA, golden visual regression baselines, WCAG accessibility audit. |

## Evidence & reporting rules
- Always report status explicitly as `PASS`, `FAIL`, `BLOCKED`, or `NOT_RUN`, separating `FRESH` from `HISTORICAL`.
- Hashes confirm byte integrity only — not digital signatures, tester identity, or release authorization.
- Package-only mode and `DIAGNOSTIC_ONLY` bundles never certify regression or browser acceptance.
- Export evidence only via explicit opt-in (`rc108_readiness.py export-run`), inspect raw logs first, and NEVER commit or share `local-stage/`, raw profiles, SQLite databases, credential files (`OPS_DEMO_LOCAL.json`, `OPERATOR_LOCAL.json`), or unreviewed screenshots.
- Do not waive requirements, weaken assertions, or perform routine version bumps while release gates are blocked. Only the owner may authorize scope changes or commercial deployment.
