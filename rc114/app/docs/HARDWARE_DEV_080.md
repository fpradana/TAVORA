# TAVORA DEV 0.80 — Hardware & Integration (PARTIAL)

Source baseline: DEV 0.70.1. Scope: kitchen print worker, ESC/POS formatting and actual loopback TCP transport. No external dependencies, no physical printer validation.

## Demo on Windows (Node 22.13–22.x)
Extract into a new folder, start `RUN_PROMOTION_LAB.cmd`, then run `RUN_PROMOTION_DEMO.cmd` once in another terminal. Keep the first terminal open. Start `RUN_PRINTER_SIMULATOR.cmd` in another terminal (loopback 49100). Execute `RUN_PRINTER_WORKER.cmd` in a separate terminal. The worker processes at most one pending routed job per invocation. Run again for additional pending jobs; never automatically reprints an old job. It logs the job ID, reported outcome and byte count, not receipt contents or credentials. The simulator logs bytes and SHA-256 only. If there are no routed pending jobs, it returns `NO_ROUTED_PENDING_JOB`. For a clean repeat demo, use a fresh extracted folder rather than deleting any existing database. Do not use real merchant data.

The worker authenticates as the enrolled synthetic kitchen device in `demo-data/promotion-lab/LOCAL_CREDENTIALS.json`, validates the lab profile and only sends the session token to the loopback API. Never share that file. The default config `apps/hardware-lab/printer.example.json` maps GENERAL, HOT and BAR to loopback port 49100. Cut disabled by default. Layout widths 32/42/48 ASCII columns (not measured paper width). The receipt formatter is a separate function, not wired to payment jobs; it validates a settled record and totals, not the authenticity of an arbitrary object.

## Explicit private LAN experiment (not tested on physical hardware)
Only on an authorized isolated test network, copy the example config to a local file, replace the station target with a known printer's literal RFC1918 IPv4 and port (e.g. 9100 if supported by the model), then explicitly run:

```
node apps/hardware-lab/run-worker.mjs local-printer.json demo-data/promotion-lab/LOCAL_CREDENTIALS.json --allow-private-lan
```

Do not run with a production network or real order data. No discovery or scanning. No public IP, DNS host names, IPv6 or link-local target. Config stays local and is never accepted from HTTP job payload. Keep epoch aligned with authority configuration. Do not infer printer compatibility from ASCII byte rendering. ESC/POS reference: Epson command list https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/commands.html and cut command https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/gs_cv.html (model support varies). Unicode converted to ASCII/transliteration or replacement character; variant and modifier displayed by ID, not friendly names. No cash drawer pulse. The optional GS V cut must be enabled only if known supported.

## Delivery semantics
- List routed PENDING jobs, format before claiming, claim via authenticated API with version/epoch and fresh command ID; never replay an ambiguous claim. A rejected or lost claim response sends zero bytes.
- Confirm current job remains CLAIMED with expected version. If changed/missing/unavailable, stop; never send. A cancellation after recheck may still race with physical send. A database transaction cannot fence an external raw TCP printer; cancellation intent is separate. Same caveat applies to pause or supervisor recovery during a live send.
- TCP sends once with 2.5s hard timeout. A clean close after local write and peer FIN reports REPORTED_SENT. This is transport evidence, not proof of paper, ink, cutter, or device-level ACK. All other transport outcomes UNKNOWN. Some physical printers may not close and therefore produce UNKNOWN even when printing.
- Resolve with new idempotency key. On ambiguous response retry *resolution* once with same command, never TCP. HTTP conflict stops. A crash may leave job CLAIMED forever. No timeout takeover or automatic resend. Worker is one-shot rather than unattended daemon.
- New `POST /api/v1/print/:tenantId/recover` accepts `{commandId,jobId,version,epoch,reason}` from an authenticated supervisor/manager/owner with POS device capability. Only CLAIMED -> UNKNOWN; original claimant preserved, reviewer and reason in immutable command journal. Before using, operator MUST stop all relevant workers and inspect printer/output; this is not a device fence. Replay same command returns original result. Then if needed existing authorized `copy` command on an eligible ORDER produces a separately marked duplicate copy. No recovery UI or bulk recovery. Original job never requeued.
- Current list limited to 200 jobs; truncated flag surfaced, station filter client-side. Large queues may require pagination later. No station-level role enforcement yet.

## QA evidence
`docs/HARDWARE_QA.log` (17/17), `docs/QA.log` (676/676), `docs/HARDWARE_STATIC.log`, `docs/OWNER_BROWSER_QA.log` (66/66 fixture-only), `docs/HARDWARE_DEMO.log` (one actual 169-byte send and second run no pending job). Actual HTTP/SQLite + TCP loopback, not physical LAN. Lost API responses simulated after actual server commit. Failure path: refused TCP and idle peer; no paper-jam simulation or real hardware ACK. Initial test setup used invalid device kind POS, corrected to TERMINAL; final test pass. Domain strict TypeScript and 48 TS/TSX parse/import checks, not full framework build.

## Open gates
Physical printer matrix, USB/Bluetooth, discovery, receipt job integration, cash drawer, barcode scanner, customer display, QRIS/payment provider verification, station authorization, durable worker reconciliation, native builds, production PostgreSQL, migrations, live browser E2E and all 186 product acceptance cases. Previous outstanding modules retained. DEV 0.80.1 should address verified payment sandbox and remaining hardware foundations; no real payment credentials or external provider integration in 0.80.
