# EA35 — Isolated customer LAN pilot

EA34 retained. A new opt-in listener binds exactly one RFC1918 IPv4 on TCP 4311, only for synthetic restaurant demo. Existing listener remains on 127.0.0.1:4310 and default launcher remains local unless explicitly opted in. No schema, financial, staff auth, catalog pricing or payment change. No additional packages.

## Architecture and controls
- Dedicated listener invokes customer handlers directly; no proxy to arbitrary staff routes. Exact method/path allowlist, Host/origin checks, cross-site rejection; only customer pages, assets, published menu, submit and own order status. No admin, owner, Ops, quick login, image studio management, generic API or operator access.
- Random access code displayed in local terminal; POST form, constant-time comparison, HttpOnly SameSite=Strict session cookie. 8-hour in-memory sessions (128 max), rate caps per source IP, bounded order ownership map. No access code in URL. Session ownership enforced before submit and on status read; duplicate request by same session uses existing idempotency. Other sessions cannot replay known request ID. Unpublished upload images denied by catalog check.
- Random UUID fallback uses crypto.getRandomValues on HTTP non-secure contexts, not Math.random. Existing local behavior preserved.
- HTTP only: not confidential against peers/on-path attackers. Do not use on shared/untrusted networks, with real data, or on internet. No TLS, device identity, table-specific pairing, or production security claims. Rate caps are pilot controls, not DDoS protection. No persistent pairing: browser refresh within session works; restart, new browser or expiry requires staff reconciliation of old orders (no automatic resubmission under new ID). Shared access code permits any invited customer to choose any available table; staff still confirms incoming requests.

## Test instructions
See MULAI_EA35.txt. Use a new synthetic directory when evaluating fresh seed. Staff process remains isolated. Windows host, phone browser, firewall, printer, and Android are independent gates. Do not disable firewall or expose admin port. If startup LAN bind fails after provisioning, existing data may already be READY; stop and correct IP then launch again, do not delete data. No new visual redesign in this iteration.

## QA evidence (Linux, Node 22.16)
- All Node suites invocation: 80/80 critical, 4/4 media, 938/938 extended = 1,022/1,022, exit 0. After final pairing-page styling and LAN-only footer change, focused customer and LAN suites 3/3 passed; overlapping tests are not added. Extended and media suites are not a separate full rerun after these presentation changes.
- Same-host actual RFC1918 listener smoke: customer join reachable; owner denied; staff listener unreachable via private IP; coordinated shutdown PASS. VM randomUUID fallback 1,000 valid unique samples. These are not additional counted Node suite tests.
- Direct Chromium test blocked at navigation by environment policy (ERR_BLOCKED_BY_ADMINISTRATOR), not a browser acceptance PASS. Windows and physical phone remain NOT_RUN. See docs/qa_ea35.
