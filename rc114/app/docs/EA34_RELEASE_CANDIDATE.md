# EA34 — Beta consolidation and release candidate

EA33 baseline retained. No transaction, catalog compatibility, schema, or accounting changes. EA34 adds a read-only preflight, updated beta landing instructions, a consolidated QA runner and Windows acceptance checklist.

## Evidence
- All 72 Node test files included exactly once in the release suite manifest (20 critical, 2 media, 50 extended). Initial combined run: 77 critical + 4 media + 938 extended = 1,019 tests passed, all exits zero. Final critical rerun following preflight/landing changes: 78/78 passed, exit zero. Media and extended source unchanged; combined latest non-overlapping evidence = 1,020 tests. This is not one single final combined invocation. The standalone preflight/launcher rerun (4/4) overlaps critical and is not added again.
- Browser HTTP bridge reruns: customer 12/12 and workspace 8/8, final printed summaries. Outer wrapper exit status not captured. Customer integration validated actual image-only publication, acceptance without recipe republish, connection outage, settlement and no duplicate POST. Browser tests use injected assets and simulated browser storage/routing, not direct-network host acceptance.
- Node 22.16.0 Linux, Python/Pillow. No Windows cmd execution, Node 26 host verification, native Android, physical printing or Rembg inference. No new visual redesign.
- Logs in docs/qa_ea34; screenshots in docs/screenshots_ea34. Local synthetic data only. Do not expose loopback demo to LAN/internet; no real transactions.

## Gate
Local web release candidate for Windows smoke testing. Tester distribution after core host smoke passes. Production remains NO-GO. A preflight READY indicates only prerequisites at time of check; it is not proof of database integrity or runtime compatibility.

QA runner: RUN_BETA_RELEASE_QA.cmd, optionally --critical, --media, --extended. All suites require final summaries and zero failures/skips/todos/cancellations. Media is BLOCKED if Python/Pillow unavailable. Interrupted or selected runs are not full release PASS. Raw QA output is private; share sanitized feedback only.
