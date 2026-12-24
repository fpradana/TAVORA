# DEV 0.07 — actual verification register

| Check | Result | Evidence |
|---|---|---|
| Prior POC regression | PASS 39/39 | QA.log |
| Prior foundation regression | PASS 28/28 | QA.log |
| AuthService / SQLite lab | PASS 39/39 | QA.log, tests/auth.test.mjs |
| Signed offline grant & PIN lab | PASS 12/12 | QA.log, tests/offline-auth.test.mjs |
| Total desktop | PASS 118/118 | QA.log |
| Strict existing domain TypeScript | PASS | CORE_TYPECHECK.log |
| Syntax and relative imports | PASS 29 TS/TSX files | SOURCE_VALIDATION.log |
| npm registry | BLOCKED | NPM_CONNECTIVITY.log EAI_AGAIN |
| PostgreSQL migration, runtime grants & RLS | NOT RUN | scripts/test-rls.sql provided; no Docker/psql here |
| NestJS HTTP, Next build/UI, Expo native | NOT RUN | missing dependencies |
| Native PIN/secure storage, physical LAN/printer | NOT RUN | lab proof only |
| 186 product acceptance cases | NOT RUN | prior PRD unchanged |

## Next verification steps (NOT RUN)
1. SETUP.cmd; record lockfile and full framework typecheck. RUN_DB.cmd; RUN_RLS_QA.cmd; fresh and repeat migrations; check API readiness fails if runtime role bypasses RLS or DB unavailable.
2. Provision two synthetic tenants, create second outlet, register cashiers, waiter, manager and terminal. Verify owner/manager/staff route guards, tenant token substitution and cross-outlet access over actual HTTP. Test role change, device revoke, invalid body, missing token, duplicate username and logout. Verify audit and no secret in responses other than one-time enrollment.
3. Open /admin, lists load by default, required and inline validation, refresh requires re-login, stale data cleared on scope change, duplicate form errors, browser 320–1440px, keyboard and screen reader.
4. Android/iOS: login, direct deep links unauthorized, role-specific workspaces, existing session during outage, expiry and logout, online revocation detected on revalidation, separate data by staff and device, pending events preserved. Native PIN currently unavailable; restart offline must require online login.
5. Retain previous LAN/printer/POS gates. No live merchant data.
