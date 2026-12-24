# EA254 — Native build integrity and offline recovery

Baseline EA248 verified (2,600 hashes). Synthetic pilot only; app runtime 0.90.27 unchanged. This batch deliberately limits new features until the native runtime is observable.

## Gap register (targeted review, not feature parity certification)
| Area | Current implementation / evidence | Remaining gate |
|---|---|---|
| Shared cashier, waiter, kitchen | Source worklists, checkout and modifiers; inherited Node tests | Expo dependency resolution, full typecheck, actual device and role UAT |
| Offline terminal | Signed lease, persistent local permit and SQLite journal, hold/recall; simulated expiry and rollback tests | SecureStore/SQLite native runtime, restart, airplane mode, power-loss and re-sync acceptance |
| Android | Separate Offline QA and Shared QA stages, explicit lock/bootstrap, artifact hash and install checks | Trusted registry, lockfile, JDK 17, configured SDK platform 37/build tools/ADB; actual Gradle build |
| Receipt | Native text COPY/preview; separate hardware-lab ESC/POS formatter and TCP simulator | No native transport/driver, no actual print or encoding/cutter acceptance |
| iOS | React Native source only in this review | macOS/Xcode, dependencies, signing and device testing |
| Web | Existing synthetic pilot and regression suite | Windows, independent web UAT, physical customer LAN and production review |

## Implemented changes
- Source stage verification now scans for unexpected files and directories, including Expo routes, local configuration and shadow modules. Known generated paths are narrowly scoped: root/workspace node_modules, mobile android/ios/.expo, root lock/marker, mobile expo-env.d.ts. These generated directories are not recursively attested; dependency integrity still relies on npm ci and toolchain trust. Extra files are never removed automatically. If a future real toolchain creates another legitimate output, review and explicitly allow it, rather than bypass validation. Parent host config is not sandboxed.
- Lock verifier rejects nonregular lock paths and requires parsed HTTPS npm registry tarball URL without credentials, backslash, query or fragment. Install/capture also revalidate the copied lock against staged manifests. This is a consistency gate, not package vulnerability scanning or a signing authority. The actual build is still untested.
- Offline permit activation and unlock recheck clock after final SecureStore writes, deny expiry or clock rollback, and persist observed expiry before denial. Existing attempt reservation, signed lease, epoch, role scope and SQLite transaction checks remain. No new PIN policy, schema, command, ledger or payment changes. Device time is not a trusted hardware clock; physical runtime and tampering remain independent gates.

## Windows build handoff
1. Extract fresh source and run VERIFY_TAVORA.cmd. On a trusted online Windows host configure Node 22.x >=22.13, JDK 17, Android SDK platform 37/build tools and ADB per existing runner. Do not bypass TLS or force dependency compatibility.
2. Run CHECK_ANDROID_READINESS.cmd --registry. Resolve actual blockers. If registry works, RUN_ANDROID_ACCEPTANCE.cmd bootstrap and RUN_ANDROID_SHARED_ACCEPTANCE.cmd bootstrap or import a matching hash-pinned lock. Preserve each lock. Recheck readiness.
3. Run RUN_ANDROID_ACCEPTANCE.cmd build and RUN_ANDROID_SHARED_ACCEPTANCE.cmd build after gates pass. Keep generated stages; source marker, APK, copied lock and report must correspond. No implicit cleanup or downgrade.
4. Follow EA218_NATIVE_RECOVERY.md for dedicated synthetic backend and explicit install/capture against a single authorized target. Complete prior native cases and EA254_NATIVE_DELTA_UAT.csv. Never uninstall or clear storage when pending commands exist. All independent results remain NOT_RUN.
5. Hardware: existing RUN_PRINTER_SIMULATOR.cmd and RUN_PRINTER_WORKER.cmd are separate lab tools; no native printer driver added. Use isolated simulator first, then implement and validate an explicit device transport with real supported printer model, encoding, paper width, job identity, disconnect/ambiguous outcomes, retry and operator confirmation. A text share, socket write or byte hash does not establish physical print completion. No actual printer or drawer action authorized by these changes.

## Rollback
Preserve EA248 source plus verified backup before using EA254; use synthetic profiles only. Do not replace generated native directories or permit/SQLite files from a live terminal. Source integrity and lab regression do not authorize production deployment.
