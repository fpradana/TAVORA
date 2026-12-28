# Iteration 2 — Production Local Hub Foundation

**Agent:** Codex (preferred for repository-wide implementation and test execution)  
**Repository:** `fpradana/TAVORA`  
**Planning branch:** `planning/v1-production-roadmap`  
**Planning head at handoff:** `069140886c434fc4c36080e3166536a7873d80be`  
**Immutable code baseline:** `work/cp36-cp40-ui-sync` @ `2fc5c0e0a9fe023a8e7b8ec2e1d483d6e8dafefa`  
**Architecture authority:** `docs/product/ADR-001-LOCAL-FIRST-SINGLE-AUTHORITY.md`
**V1 scope decisions:** `docs/product/TAVORA_V1_SCOPE_DECISIONS.md`  
**Scope:** production runtime foundation only. This is not a release authorization.

## Why this iteration exists

The selected V1 architecture is local-first with one Local Hub authority. Source inspection confirms neither current runtime can simply be exposed as production staff service:

- `scripts/beta-local.mjs` is explicitly a closed synthetic pilot. It binds staff to `127.0.0.1`; its optional LAN listener is customer-only.
- `apps/local-hub/server.mjs` is a demo POC using hard-coded demo bearer tokens. `run.mjs` can opt into `0.0.0.0` with `POC_LAN=1`.
- `apps/unified-lab/server.mjs` contains substantial existing domain and API composition but explicitly enforces loopback-only Host/origin checks and reports synthetic-only mode.
- The existing domain services and `auth-core` may be reusable, but must be reviewed for production assumptions before exposure.

Do not solve this by changing a bind address, disabling the loopback guard, or reusing demo credentials.

## Single outcome

Create a **separate, production-oriented Local Hub runtime foundation** with a defensible identity/trust boundary. It must be possible to install and start the hub in a dedicated data directory without creating demo users, demo sales, synthetic subscriptions or test credentials.

This iteration deliberately does not port all product workflows. It establishes the secure runtime boundary on which the next operational vertical slice can safely be built.

## Required work

1. Inspect only the relevant source/test areas first:
   - `apps/local-hub/**`
   - `apps/unified-lab/server.mjs`, `apps/unified-lab/auth*` if present and relevant
   - `packages/auth-core/**`
   - `apps/saas-lab/server.mjs` and service only where identity/provisioning is reused
   - existing Local Hub, auth, unified, LAN, backup and security tests
   - root scripts and supported Node runtime
2. Write a short source-grounded implementation note before coding. Identify exactly which services can be reused and any demo/synthetic assumptions that prevent reuse.
3. Add a separate production Local Hub entrypoint/package boundary. Do not mutate the closed synthetic beta semantics or demo POC behavior.
4. Implement a first-run owner/bootstrap path that does not ship fixed credentials, demo passwords, hard-coded bearer tokens or operator-token-derived signing keys. Bootstrap secrets must be one-time, high entropy, safely stored/consumed, and never logged.
5. Implement authenticated session lifecycle and server-side authorization using reviewed existing primitives where suitable. Enforce tenant/outlet/device scope at the API boundary.
6. Default to loopback. LAN mode must fail closed unless an explicit production transport/security configuration is present. Do not send passwords or bearer tokens over plaintext LAN HTTP. Do not treat private IP as authentication. If certificate provisioning/rotation is not safely supportable in this iteration, keep LAN disabled and document the exact blocker.
7. Expose only minimal runtime endpoints needed to prove the boundary (health/readiness, bootstrap/enrollment, login/session/logout and scoped identity/device introspection). Do not expose synthetic/demo operational APIs.
8. Add structured, sanitized audit events for bootstrap, enrollment, login failures/success, logout, session revocation and authorization denial. Never log secrets or raw credentials.
9. Add deterministic tests for:
   - no default/demo credentials;
   - bootstrap token one-time use, expiry, replay and safe failure;
   - login/session/logout and revocation;
   - tenant/outlet/device isolation;
   - unauthorized direct API calls;
   - loopback default and non-loopback fail-closed behavior;
   - LAN plaintext rejection;
   - restart persistence and session invalidation policy;
   - request size, rate limiting and malformed input.
10. Add runbook documentation for first-run setup, backup boundary, secure LAN prerequisites, credential rotation/revocation, logs and recovery.

## Explicit non-goals

- Do not port all POS/KDS/shift/inventory/finance APIs in this iteration.
- Do not expose the synthetic `createUnifiedServer` wholesale.
- Do not change `beta-local.mjs` to listen on LAN.
- Do not enable public internet exposure, cloud sync or SaaS billing.
- Do not add PostgreSQL as a second writer.
- Do not weaken tests, delete old tests, alter formal acceptance expected results, or claim physical LAN acceptance from unit tests.
- Do not bump dependencies or reformat unrelated files.
- Do not modify `main`, `rc114-import`, `v0.1-beta-rc114`, the immutable baseline branch, or production data.

## Verification strategy

- Run the smallest relevant existing auth/Local Hub tests first.
- Add focused new tests for every new behavior.
- Run typecheck and targeted tests for changed workspaces.
- Run the full test suite only if shared auth-core or global runtime behavior changed; explain the reason and report exact command/result.
- No need to rerun unrelated Playwright/Android suites for a backend-only change unless the changed contract affects them.
- Do not run destructive migrations against existing demo/pilot databases. Use temporary isolated test directories and synthetic fixtures.
- Report exact test counts and commands; no unverified PASS claims.

## Stop conditions

Stop and report without implementing a workaround if:
- existing auth primitives cannot provide secure production bootstrap/session behavior without a broader security redesign;
- key storage, TLS/certificate lifecycle or secure enrollment cannot be implemented safely within the bounded scope;
- a change would require exposing demo-only routes or weakening existing loopback protections;
- a migration would mutate existing user/pilot data;
- requirements conflict with ADR-001.

If blocked, return the smallest architecture decision/change required, not a speculative implementation.

## Required deliverables

1. Production Local Hub runtime foundation in a dedicated path.
2. Focused tests and a reproducible start/test command.
3. First-run and security runbook.
4. Updated architecture/implementation evidence with explicit states: implemented, automated-tested, not physically tested.
5. One commit on a new branch created from the immutable code baseline (do not commit to the planning-doc branch or main).
6. Final report: changed paths, commit SHA, tests/commands, security decisions, known limitations and exact next iteration.

## Completion definition

This iteration is complete only when the production runtime can start independently of synthetic beta/demo provisioning, establish a non-demo owner identity securely, enforce server-side scoped sessions, and fail closed for any unconfigured LAN exposure. A localhost-only secure runtime is an acceptable first result if LAN TLS provisioning is not yet ready; label LAN as NOT_IMPLEMENTED/NOT_RUN, never PASS.
