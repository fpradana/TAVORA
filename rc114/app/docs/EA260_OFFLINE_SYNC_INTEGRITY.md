# EA260 — Offline synchronization integrity and crash recovery

Baseline EA254 verified (2,617 files), synthetic pilot only. Native runtime 0.90.27 unchanged. Shared portable sync client also used by the Node wrapper; no API, schema, dependencies, settlement algorithm or signed envelope changes.

## EA255–260 changes
- EA255: audit ACK/retry lifecycle. A late response used to count ACK even if an UPDATE changed no PENDING row; a failed late response could recreate a retry row for an already ACKED event.
- EA256: revalidate the whole returned prefix against the current sequence, ID, hash, body and status inside one SQLite transaction. Count only new ACK transitions. Conflicts remain sticky; no automatic repair, deletion or forced ACK. If another connection already ACKed the event, report refresh required rather than counting it again. SQL fault rollback tested.
- EA257: validate local event body hash before signing, preserve evidence and return LOCAL_INTEGRITY_ERROR on mismatch. Stop the batch without sending any event. Respect a later event's retry deadline; after transport failure read current retry counters and do not recreate obsolete retry rows. Pull is idempotent for an identical overlapping page; invalid cursor/page sizes are denied before network I/O. Pull does not ACK the local outbox.
- EA258: explicit native feedback for changed queue state and local integrity failure; no new supervisor mutation or conflict-resolution authority.
- EA259: abrupt process exit probe (Node SQLite/WAL) before and after payment commit. Reopen and verify original IDs, exact command replay, and no duplicate financial effect. This is a process exit test, not simulated physical power loss or native filesystem acceptance.
- EA260: focused/registered regression, Android preflight, source packaging and updated device UAT. No native build claimed.

## Operator procedure
1. For REFRESH_REQUIRED, reload queue status before any explicit retry. Do not treat this result as a new ACK.
2. For LOCAL_INTEGRITY_ERROR, stop sending, preserve database and signing key and contact supervisor. Do not edit event body/hash, clear storage, re-enroll or manually mark ACKED. A matching hash is not a complete cryptographic attestation of a compromised device.
3. For BACKOFF, respect the retry deadline. For GAP/CONFLICT, use the existing evidence report and review workflow; do not advance the sequence manually. An unresolved conflict remains unresolved even if a stale success response arrives.
4. For a lost response, reopen original scoped storage, authenticate online and explicitly replay after backoff. No new payment command to replace an ambiguous one. Confirm server reconciliation and physical cash handover separately.

## Limits and acceptance
Tests use two real Node SQLite connections and synthetic transport replies, plus inherited actual lab HTTP tests. Concurrent transport requests are not prevented across processes; server-side idempotency remains mandatory. No native SQLite, SecureStore, Expo/Gradle build, physical printer or device power failure verification. Native visual acceptance still NOT_RUN. Refer to EA254_BUILD_AND_DEVICE_GATE.md for trusted Windows build prerequisites. No automatic conflict resolution or full financial migration added. The standalone process probe is not counted in registered Node regression.

## Rollback
Keep EA254 source and a verified pre-upgrade snapshot. Never downgrade or clear a terminal with unsynchronized sales to pass a test. Run VERIFY_TAVORA.cmd on a new extracted folder. Synthetic data only until independent acceptance and deployment/security review. Production NO_GO.
