# Release gates

Authority: `rc114/README_RC114_START_HERE.txt`, `rc114/release/rc114/RELEASE_REVIEW.md`, `rc114/app/docs/EA300_PILOT_FREEZE.md`, `rc114/app/docs/EA312_RELEASE_HANDOFF.md`, `rc114/app/docs/RELEASE_GATES_091.md`.

## Current decision
- **Commercial release gate:** `HOLD` (`release_authorized: false`)
- **Production release:** `NO_GO`
- **Local synthetic web pilot candidate** (`a45435c`, with related full browser and APK evidence from `b502cf4`): current core CI 4/4 SUCCESS, prior eight-job CI and full browser evidence verified. External acceptance remains open.

## Release gate status
| Gate | Status | Notes / Requirement to clear |
|---|---|---|
| Browser QA and current handoff validation | `FRESH_CLOUD_PASS` | CP46/CP50 CI 52278206305 at b502cf4, independently verified 23/23 Playwright groups and 142/142 entries, 1,296 tests, FULL_RUN_ARTIFACTS_CONSISTENT. Latest a45435c server-only override passed current core CI; prior browser evidence retains exact source attribution. |
| Mobile strict TS & Expo SDK 58 alignment | `CLOSED_CLOUD` | Fixed in CP2 (`7b55f1c`); `typecheck` all workspaces exit 0, `expo install --check` exit 0, `expo export` Android/iOS exit 0, 275/275 native tests PASS. |
| Android APK preflight (`ea38-android-readiness`) | `CLOSED_CLOUD` | `PREFLIGHT_PASS_NOT_BUILD` (`exit 0`, 0 blockers) with JDK 17 + SDK 37 + isolated lockfiles (`dc863f57...`). |
| Android Gradle QA APK compilation | `FRESH_CLOUD_PASS` | CP46/CP50 CI 52278206305 compiled signed standalone/shared/offline QA APKs. Checksums, source marker and lock verified. Physical install and upgrade remain NOT_RUN. Earlier Maven 429 is historical. |
| Windows host acceptance | `NOT_RUN` | Run `RUN_FINAL_QA_RC114.cmd` and `START_PILOT.cmd` on physical Windows (Node 26 target in `rc102_closeout.py` / supported Node 22.13+). |
| Independent web UAT | `NOT_RUN` (0/66) | Execute 60 required localhost cases from external copy of `PILOT_TESTER_COPY.csv` (`P11/P12/P13/P16/P43/P51` excluded only for proposed localhost scope; `P15` browser print & `P41` human decision required). Review with `ea300-pilot-review.mjs`. |
| Formal PRD acceptance | `NOT_RUN` (0/186) | Execute exact actions/expected outcomes in `formal_acceptance_186.csv` with tester, date, env, and SHA-256 evidence. |
| Physical hardware & LAN | `NOT_RUN` | Real USB/BT/LAN thermal printers, cash drawers, separate LAN devices, WAN/LAN partition & offline recovery, real Android/iOS devices (`14 offline + 38 shared`). |
| Production backend / PG parity | `OPEN` | Port/implement operational POS, KDS, shift, inventory, finance, reservation, production, and delivery schemas & APIs on NestJS/Prisma/PostgreSQL beyond the 11 verified foundation RLS tables. |
| Security, privacy & accounting | `PARTIAL` | Scoped automated negative tests, PG RLS and zero findings in audited resolved dependency graphs passed. Independent penetration test, production key management/rotation/attestation, UU PDP retention/purge review, real PSP/QRIS certification, accounting policy sign-off (incl. populated-outlet cutover). |
| Install/upgrade & endurance | `PARTIAL` | Clean installer/upgrade tests, multi-hour load/endurance SLA, golden visual regression baselines, WCAG accessibility audit. |

## Evidence & reporting rules
- Always report status explicitly as `PASS`, `FAIL`, `BLOCKED`, or `NOT_RUN`, separating `FRESH` from `HISTORICAL`.
- Hashes confirm byte integrity only — not digital signatures, tester identity, or release authorization.
- Export evidence only via explicit opt-in (`rc108_readiness.py export-run`), inspect raw logs first, and NEVER commit or share `local-stage/`, raw profiles, SQLite databases, credential files, APKs, or unreviewed screenshots.
- Do not waive requirements, weaken assertions, or perform routine version bumps while release gates are blocked. Only the owner may authorize scope changes or commercial deployment.
