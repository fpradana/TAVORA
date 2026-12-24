# EA38 — Android acceptance readiness

The existing Android source and profile IDs remain unchanged (native 0.90.27, not a new Android release). EA38 adds a combined, machine-readable host gate via `CHECK_ANDROID_READINESS.cmd` (or `node scripts/ea38-android-readiness.mjs`). It evaluates the offline and shared isolated mobile stages separately; no package install, native generation or device mutation. Optional `--registry` checks registry reachability only, not dependency resolution. The stage source is hashed by the existing stage tool. Never treat `PREFLIGHT_PASS_NOT_BUILD` as a successful APK build.

Host procedure (Windows, synthetic QA):
1. Configure Node 22.x >=22.13, complete JDK 17, matching Android SDK/platform 37, build-tools and ADB per existing build configuration. Do not bypass TLS or firewall protections.
2. Run `CHECK_ANDROID_READINESS.cmd --registry`. On a trusted network use `RUN_ANDROID_ACCEPTANCE.cmd bootstrap` and `RUN_ANDROID_SHARED_ACCEPTANCE.cmd bootstrap` to explicitly create each stage lock; save hashes. If registry/dependencies cannot resolve, record failure and review manifests rather than forcing install.
3. Repeat readiness check. If all gates pass, run `RUN_ANDROID_ACCEPTANCE.cmd build` and `RUN_ANDROID_SHARED_ACCEPTANCE.cmd build` separately, following the existing device acceptance documents. Only use explicit verified APKs and the isolated synthetic backend. Use USB/ADB reverse for loopback; LAN customer listener is not an Android staff backend.
4. Run device workflows for offline recovery, shared orders, financial reconciliation, printer and role isolation; capture sanitized evidence and compare expected results. No real money or production credentials.

Actual host evidence: `qa_ea40/android-readiness.json`. Both stages prepared with 103 files each, Node and npm passed. Lock, SDK/platform tools, JDK 17 and registry access blocked here. No dependency resolution, typecheck of installed native dependencies, Gradle build, APK install, device acceptance or iOS run was performed. Native source-level backend tests are separate from device tests.
