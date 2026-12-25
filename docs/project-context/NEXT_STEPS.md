# Next steps & prioritized roadmap

## Completed in CP1–CP5 batch (`work/cp1-cp5-batch`)
- Browser QA defects (`RC42`, `RC48`, `RC66`) and `/favicon.ico` 404 fixed; **23/23 Playwright groups PASS (142/142)**.
- Mobile strict TS (4 errors) fixed and 5 Expo SDK 58 patch versions aligned (`typecheck` & `expo install --check` green).
- Full regression (`1,234` + `57` + `3` = `1,294` PASS), 56/56 Python QA tests, `FULL_RUN_ARTIFACTS_CONSISTENT` bundle, Docker PG 16 + RLS + NestJS smoke all green.
- Android preflight cleared (`PREFLIGHT_PASS_NOT_BUILD`, 0 blockers) and `offline` & `shared` `expo prebuild` verified; Gradle APK build blocked externally by Maven Central `HTTP/2 429`.

## Remaining priorities
1. **P0 — Complete Android APK Release Build (Unthrottled Runner / Windows):** Retry `TAVORA_QA_PROFILE=offline` & `shared` `node scripts/android-acceptance.mjs build` on an unthrottled CI runner (e.g., GitHub Actions) or Windows host where `repo.maven.apache.org` is not rate-limited; also optionally accept `platforms/android-37.0` in `scripts/android-acceptance.mjs:30` if owner approves.
2. **P0 — Independent Web UAT & Windows Acceptance (Human / External):** Execute 60/66 required localhost UAT cases from external `PILOT_TESTER_COPY.csv` and `RUN_FINAL_QA_RC114.cmd` / `START_PILOT.cmd` on Windows Node 26 (or supported Node 22.13+).
3. **P1 — Lightweight GitHub Actions CI (Cloud):** Add CI running Node 22 tests, 56 Python QA tests, workspace `typecheck`, `next build`, `expo install --check`, Docker PG 16 RLS smoke, and isolated Android APK build (GitHub runner egress avoids shared VM 429).
4. **P1 — Reconcile Stale In-Package Labels/Docs (Owner Approval):** Align `/beta` `RC96`, CLI `EA300`, `HealthController` `0.10.5`, and stale `REQUIREMENT_AUDIT_091.csv` pointers during an intentional release checkpoint.
5. **P2 — PostgreSQL/API & Next.js Parity Blueprint (Design Only):** Produce incremental migration plan from `unified-lab` SQLite (148 tables) to NestJS/Prisma/PG RLS (currently 11 foundation tables) and Next.js backoffice (currently 4 routes) without disrupting the frozen pilot.
6. **External Gates (Non-cloud):** Real Android/iOS devices (`14 offline + 38 shared`), physical thermal printers/LAN partition, formal PRD acceptance (`0/186`), independent pentest/security, accounting/tax/privacy sign-off.
