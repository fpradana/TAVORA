# EA254 QA evidence

- EA248 baseline SHA-256 verification MATCH: 2,600 files.
- Full Node regression: ALL_NODE_SUITES_PASS, 1,170/1,170, critical 223, extended 943, media 4; 112 registered test files. Zero failures, skipped, cancelled or todo. Includes six new focused tests; do not add them twice.
- Focused regression: 55/55, including stage extra files and retained generated output, registry URL validation, expired/rolled-back clock during offline permit persistence. Existing hardware-lab tests included in full regression; they are simulator and synthetic server checks, not physical printing.
- 68 mobile TypeScript/TSX files syntax-transpiled, no errors; strict TypeScript check of offline-access-core.ts exit 0. Full dependency-aware native typecheck not performed.
- Both Android profiles stage 111 files, Node/npm pass. Lock, registry, SDK/platform/tools/ADB and JDK 17 blocked. No APK, native rendering, physical printer, iOS, device acceptance or independent UAT. Eight new native delta cases NOT_RUN. No web browser re-test (no web UI changed).
- Runtime version 0.90.27 unchanged. No dependency, API server, schema or settlement change. Stage output allowlist must be checked on first actual Expo/Gradle run; no arbitrary generated output deletion. Hash verification is not a digital signature.
