# RC96 — Release gate
Local synthetic scope only; RC90 scope and correction policy retained. Landing onboarding, small-width CSS, QA evidence validator, Windows preflight wrapper and instructions updated. No schema or POS/finance/inventory engine change. Browser plan freezes expected IDs including HOST-STOP: 23 groups, 142 group-scoped entries (includes repeated shutdown and overlapping scenarios). Missing, duplicate, unexpected or invalid entries cannot PASS.

| Gate | Requirement |
|---|---|
| Source/package | Exact manifests and isolated copy match |
| Internal tests | Full 1234, extended 57, host 3, Python report validator 7 |
| Windows | Actual exact candidate on Windows Node 26 |
| Browser | Frozen browser plan and responsive visual review |
| Independent UAT | 60 required local web / 66 total |
| Formal acceptance | 186 original cases, NOT_RUN until performed |
| Commercial | HOLD; no accounting approval, real provider, migration, reversal, native or physical certification |

No further feature development proposed before local pilot QA unless actual blocker found. All earlier evidence historical. Scope exclusions remain proposed, not waived by user.
