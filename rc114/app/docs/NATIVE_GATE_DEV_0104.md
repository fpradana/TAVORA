# First integrated application acceptance — manual checklist (NOT_RUN)
Use only synthetic data. Record OS/SDK/build commit and command exit code. Never share passwords, setup tokens, device secrets, real customer data, or raw .env files.

| ID | Test | Expected |
|---|---|---|
| B01 | Fresh install on Windows from ZIP; `SETUP.cmd` | npm dependency graph/Expo check/Prisma generate/full TS/Next build succeed; save lockfile |
| B02 | DB migration on empty dev volume then rerun | 11 required tables, idempotent migration deploy, runtime RLS smoke passes |
| B03 | Start API; `RUN_API_SMOKE.cmd` | live/ready 200; anonymous protected endpoints 401 |
| B04 | Provision synthetic tenant; owner signs in web | tenant/outlet IDs, admin list auto loads, no password/token in browser logs |
| B05 | Publish two menu products and price change | new version; previous historical version intact |
| B06 | Android emulator or USB development build | no native compilation/Metro errors, login opens |
| B07 | Wrong password, foreign outlet, revoked device | rejected; correct session role opens workspace |
| B08 | Opening shift, cart, variant/modifier, order and cash payment | correct total and change; receipt; single local ledger effect |
| B09 | Airplane mode while logged in; add new local bill and pay | durable local operation; pending visible, not falsely marked synced |
| B10 | Force close while offline | no new login without online session (known gap); pending records preserved |
| B11 | Reconnect, sign in, reopen order and shift reports | data recovered; no loss; native upload still deliberately unavailable |
| B12 | Rapid double tap checkout and insufficient cash | one capture; clear field-level error for insufficient cash |
| B13 | Open direct route after login; Android back/rotation | proper screen or controlled access/error, no duplicate draft |
| B14 | 320dp/390dp/800dp, large text, TalkBack | no clipping or inaccessible checkout; document any defects with screenshot |
| B15 | Build iOS on macOS/Xcode | actual build and repeat device workflows; independent platform gate |

`RUN_FRAMEWORK_QA.cmd` exports JS bundles only and is not evidence of B06/B15. `RUN_API_SMOKE.cmd` is read-only unauthenticated API smoke; not full auth scenario. Report a failure at the earliest gate rather than adding more product modules. Preserve original test artifacts and use synthetic screenshots.
