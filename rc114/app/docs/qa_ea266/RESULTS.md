# EA266 QA evidence

- EA260 source archive verification: 2,637/2,637 byte SHA-256 MATCH.
- Initial all registered Node regression: 1,186/1,186 (critical 239, extended 943, media 4). No failed, skipped, cancelled or todo tests. 114 registered test files.
- Added case-alias and symlinked SHM guard and seventh test after initial critical run. Final critical 240/240; focused 7/7. Combined coverage 1,187 passing tests, not one all-suites run of final revision. Extended and media were not repeated after final guard correction. Focused tests not additive.
- Actual disposable Linux CLI smoke: 5 checkpoints (clean read-only preflight, actual startup & active lock, graceful stop & sanitized report, existing profile check, interrupted metadata preservation). Not Windows CMD execution.
- UAT template structural validator: INCOMPLETE, 48 NOT_RUN, zero structural issues. Human acceptance not performed.
- Android preflight: both profiles staged 111 files; lockfile, registry, SDK/ADB and JDK 17 BLOCKED. APK NOT_BUILT. No native or browser UI changed; no new rendering or physical device test.
- No API, schema, settlement, native runtime or dependency changes. Guard rejects linked/noncanonical owned files and path ancestors; not protection against hostile local races. Windows junction semantics and physical printer, phone LAN and independent UAT still open. Synthetic private pilot only, production NO_GO.
