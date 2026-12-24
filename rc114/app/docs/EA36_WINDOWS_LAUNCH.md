# EA36 — Windows launch & recovery readiness

Baseline: EA35, no feature removals. Scope: synthetic local web demo. No schema, financial, customer LAN session model, or authentication redesign. No added dependency, paid service, administrator elevation, automatic install or firewall mutation.

## What's new
- `START_TAVORA.cmd` checks Node 22.x >=22.13 and launches the restaurant demo from its own directory. On Windows, requests opening the default browser only after the server is ready; the terminal prints the manual URL. Failed launch remains visible via pause.
- `CHECK_TAVORA.cmd` runs a read-only preflight. Checks SQLite, runtime version, expected data files and marker, access permission hints, staff loopback port and, when explicitly selected, the private LAN adapter address and customer port. A preflight cannot guarantee permission, disk integrity, future port availability or firewall access. No data created in check mode.
- `--existing-data DIRECTORY` requires an existing READY synthetic folder, never seeds a replacement on an incorrect path. Select the actual restaurant-demo folder, with prior verified backup. Preserve the older source and do not downgrade against a changed database. `--lan PRIVATE_IPV4` must match an actual private adapter. No environment-variable opt-in for this new launcher; old entry points still work.
- Actual `startBeta` now rejects non-regular data/required files and non-synthetic markers, even when invoked without preflight. Existing exclusive lock and staff port reservation remain authoritative. A LAN bind can still fail after seeding if the port changes between check and startup; preserve data and retry with corrected configuration.
- Shutdown handling in the new entry point registers before startup; Ctrl+C requests cleanup after startup completes. Force termination or power loss can still leave stale lock; never delete it automatically.

## QA evidence
Node 22.16 Linux: critical 85/85, media 4/4, extended 938/938 = 1,027/1,027, no failed/skipped/cancelled/todo. Five new focused assertions/tests included in critical count (not additional). Actual subprocess smoke: first start, four HTTP routes, graceful shutdown, same-data restart and four HTTP routes, byte-identical seeded history and credentials, no stale lock. No browser tests rerun in EA36. Existing EA35 evidence is historical. See `docs/qa_ea36/`.

Windows host, .cmd invocation, explorer auto-open, physical phone, physical printer and APK remain NOT_RUN. No production readiness claim. Run `WINDOWS_SMOKE_TEST.txt` before distributing to testers. See `MULAI_EA36.txt` for usage and recovery guidance.
