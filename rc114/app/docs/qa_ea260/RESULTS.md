# EA260 QA evidence

- EA254 source archive SHA-256 verification: 2,617/2,617 MATCH.
- Full registered Node regression: ALL_NODE_SUITES_PASS, 1,180/1,180; critical 233, extended 943, media 4; 113 files. No failures, skipped, todo or cancelled. Includes 10 new sync tests; focused results not additive.
- Two independent Node SQLite connections and synthetic transport: 10/10 focused, including duplicate/stale ACK, sticky conflict, stale retry, exact body comparison, local integrity check, retry deadline, overlapping pull, UI feedback and atomic rollback. Inherited extended suite includes actual synthetic HTTP replay and 10,000 offline sales stress.
- Standalone process probe: 2/2 PASS (abrupt child process exit before and after COMMIT, same payment command and event ID); not counted in Node suite. This is a process termination test, not Android runtime or physical power failure.
- Native syntax 68/68 PASS; strict TypeScript sync-feedback.ts exit 0. No full native typecheck or rendering.
- Android Offline QA and Shared QA: staging 111 files each PASS; lockfile, registry, JDK 17, SDK/ADB BLOCKED. No APK, native device, physical printer, iOS, independent UAT. Eight delta scenarios NOT_RUN.
- Runtime 0.90.27 unchanged. No API server, schema, dependency or settlement algorithm change. No web UI browser regression (no web UI changed). The portable sync behavior is shared by the Node wrapper. No automatic conflict resolution or forced ACK.
