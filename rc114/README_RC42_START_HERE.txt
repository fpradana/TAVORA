TAVORA BETA 0.1 RC42 — DEVELOPMENT CANDIDATE / SYNTHETIC LOCAL PILOT ONLY
Start: START_TAVORA_RC42.cmd.
Targeted automated QA: RUN_RC42_VALIDATION.cmd.
Final full Node and new browser QA: RUN_RC42_VALIDATION.cmd --full --browser (from CMD).
Package only: RUN_RC42_VALIDATION.cmd --package-only.
Existing RC and master launchers bind older baselines and are historical only. Do not use them for RC42 sign-off.
Do not use real-money profiles. Existing populated outlets must not activate or downgrade business-date policy. Verified snapshot assessment (read-only, no migration): node qa/rc42-migration-preview.mjs <verified-snapshot-folder> Asia/Jakarta 240
The preview counts period changes and affected closed periods; it does not authorize conversion. Financial/accounting approval and a separate migration design remain required.
Windows Node 26, direct browser acceptance, formal acceptance and independent UAT remain pending. See release/rc42/RELEASE_REVIEW.md. Commercial release HOLD.
