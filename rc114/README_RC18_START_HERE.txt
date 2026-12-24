TAVORA BETA 0.1 RC18 | FORMAL EVIDENCE REVIEW

No app source change from FIX1. RC16: formal evidence review; RC17: 16
regression rechecks; RC18: evidence verification and distribution package.

Start the existing START_TAVORA_RC15.cmd to launch the unchanged app.
RUN_RC18_VALIDATION.cmd: verify package, evidence, isolated copy, 16 suites.
Optional --mode package: integrity and evidence only.
Optional --mode full: additionally run RC15 integrated validation. Its own
results remain in RC15_VALIDATION_RESULTS. These can include blocked browser
tests if Playwright is unavailable.

No test required now. Extract into a new folder, do not overwrite previous
versions. Use synthetic data only. 336/336 tests passed on Linux Node 22.16;
45 formerly unmapped criteria have related recheck references. This is not
formal acceptance. 39 still lack exact references, and every formal criterion
remains NOT_RUN. Physical LAN, printer, native, and independent UAT remain
open. No commercial release approval. See release/rc18/formal_review_186.csv
and local_validation.json. SHA-256 verifies bytes, not authenticity.
