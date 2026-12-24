TAVORA BETA 0.1 RC24 | REMAINING ACCEPTANCE REVIEW

RC19 review remaining 39 formal criteria; RC20 monetary boundary checks;
RC21 authorization rechecks and CSV serializer checks; RC22 external and
hardware simulation rechecks; RC23 evidence validation; RC24 packaging.
Source FIX1 unchanged. Use START_TAVORA_RC15.cmd for the application.
RUN_RC24_VALIDATION.cmd runs package + evidence + isolated targeted QA.
Optional --mode package verifies bytes and related evidence only.
Optional --mode full also runs inherited RC18/RC15 validation (including
newer browser checks). It does not automatically rerun the entire Master QA.
For full Master QA use RUN_MASTER_QA_RC15.cmd separately if required.

Do not overwrite earlier source folders. Use synthetic data only.
362/362 Linux Node 22.16 tests: 357 regression rechecks, 5 new unit checks.
28 more criteria have related evidence; 11 without new references remain
open (9 implementation gaps/indications and 2 insufficient evidence).
All 186 formal and 66 independent pilot acceptance statuses remain NOT_RUN.
Related evidence is not exact acceptance; physical hardware and provider
simulations are not real-world certification. Windows launchers and pending
RC12/RC15 browser checks still need execution before relevant release gates.
No commercial release approval. See release/rc24/remaining_39_review.csv.
SHA-256 verifies bytes against manifest, not authenticity.
