TAVORA BETA 0.1 - RELEASE CANDIDATE 1 (RC1)
===========================================
Scope: supervised localhost web evaluation with synthetic data ONLY.
This is a distribution candidate, not commercial approval. No LAN, native,
physical printer, live payment, real restaurant data, or internet hosting.
App bytes are the verified EA312 NODE26_WEB_FIX1 baseline. In-app EA300/EA312
labels remain unchanged intentionally. No app code change. Node 22.13+ (22.x)
or 26.x; Windows Node 26.14.0 was used for historical QA. Do not downgrade.

1. Extract to a NEW short writable path (e.g. D:\TAVORA_RC1). Do not overwrite
   FIX1 or copy real databases. No npm install needed for local web.
2. Run RUN_RC1_VALIDATION.cmd (Node only). This verifies the outer package and
   runs five synthetic host tests in temporary directories. Report:
   RC1_VALIDATION_RESULTS\host.tap. Stop on failure; review before sharing.
3. For supervised demo use START_TAVORA_RC1.cmd (normal user, no admin).
   Follow READY URL, use local demo credentials per app/docs/EA312_RELEASE_HANDOFF.md.
   Close with Ctrl+C. Never share credentials, database or raw private logs.
4. Optional full 87-check master re-execution: RUN_MASTER_QA_RC1.cmd.
   Uses v41 corrected procurement checks and all other v40 groups. Reuse prior
   Python environment by setting TAVORA_QA_PYTHON to its python.exe path in CMD.
   Otherwise use SETUP_QA_OPTIONAL.cmd (downloads dependencies/browsers).
   RUN_MASTER_QA_RC1.cmd --resume reuses eligible verified groups within this kit.
   Full regression runner: python qa/regression_v4.py app (same Python env).
5. Acceptance: COPY release/PILOT_TESTER_COPY.csv OUTSIDE this package before
   editing. Use original scenarios and expected outcomes, record real evidence.
   REVIEW_PILOT_ACCEPTANCE.cmd checks structure only, not truth or approval.
   The 60 required local-web cases are distinct from 6 excluded LAN/native cases.
   P15 browser print readability and P41 human usability/signoff remain required.
   See release/pilot_acceptance_66.csv and formal_acceptance_186.csv for mappings.

Historical QA: 1234 regression + 63 extended + 87 master checks passed on FIX1
across six runs. Not unique tests, not a single run; raw archives remain with
owner (not distributed). evidence_index.json references hashes, and the
consolidated_checks.csv identifies selected runs. 343 evidence hashes checked.
Historical references are not independent acceptance. 0/66, 0/186 signoff.
RC1 outer packaging and launcher are new. Local Linux host checks do not prove
Windows launcher compatibility. Source-level tests in historical docs refer
to their original snapshots, not current distribution. Formal release HOLD.

Byte integrity manifest excludes itself; not a digital signature. Do not edit
listed files. Output folders, optional virtual environment and local demo data
are unlisted; verifier checks listed bytes, not extra runtime data.
