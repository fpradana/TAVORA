# Physical device / integration gates — NOT_RUN
Use only synthetic data, private test LAN, known compatible printer. Record device model, OS, Expo SDK, lockfile, build ID, logs, DB counts, receipt copies, router state. Stop if mismatch or loss. Never claim full product QA based on desktop suite.

| ID | Procedure | Expected | Status |
|---|---|---|---|
| N01 | Install development build on Android tablet | launch, route navigation and local database open | NOT_RUN |
| N02 | Install development build on iPhone/iPad | same; local network permissions handled | NOT_RUN |
| N03 | Create sample order, airplane mode, pay Rp150000 | due Rp140910; change Rp9090, pending +1 | NOT_RUN |
| N04 | Force-stop after success and reopen/reboot | paid and outbox persist; draft recoverable | NOT_RUN |
| N05 | Kill process while native transaction committing using fault instrumentation (not yet added) | either full commit or none | NOT_RUN |
| N06 | Connect phone to private LAN and sync simulator | ack clears pending and cloud count increases once | NOT_RUN |
| N07 | Repeat N06 with lost ACK proxy (requires fault harness) | exactly one cloud projection | NOT_RUN |
| N08 | Disconnect WAN, keep LAN; send two client requests to hub | shared order commits once; hub remains reachable | NOT_RUN |
| N09 | Turn off hub, attempt shared pay | client must not locally settle shared bill; mobile hub UI not yet implemented | NOT_RUN |
| N10 | Fill sandbox storage and attempt native commit | clear error, no false success | NOT_RUN |
| N11 | Connect compatible ESC/POS LAN printer to hub and explicitly send synthetic receipt with printer.mjs | correct amounts and readable receipt; manually verify paper | NOT_RUN |
| N12 | Repeat N11 from native Android/iOS integration | correct physical receipt; native printer adapter not yet implemented | NOT_RUN |
| N13 | Unplug printer mid-print | failure/uncertain; no duplicate payment or blind retry | NOT_RUN |
| N14 | Test 24h offline and resume, 1000 native sales with instrumentation | exact count and totals; no loss/duplication | NOT_RUN |
| N15 | PostgreSQL runtime role, migration, RLS, pooled sessions and concurrent transactions | tenant isolation, atomic writes | NOT_RUN |
