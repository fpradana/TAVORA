TAVORA RC108 — local synthetic beta QA handoff, application RC96 unchanged
1. Extract to a NEW folder. Run PREFLIGHT_RC108.cmd. If dependencies missing, use SETUP_QA_OPTIONAL.cmd only if willing to install packages over network. Do not disable browser security restrictions. If preflight blocked, record the reason.
2. Run CHECK_TAVORA_RC96.cmd and START_TAVORA_RC96.cmd for synthetic smoke evaluation. Stop the app normally before running QA. No real data or money.
3. Run RUN_RC96_VALIDATION.cmd --full --browser once. Record the exact output folder, including failed or blocked runs. All previous app and QA runner files intentionally unchanged.
4. Optional: in Command Prompt from package root, create a new evidence ZIP OUTSIDE the extracted package, e.g.:
   QA_EVIDENCE_RC108.cmd export-run "C:\Tavora\RC96_VALIDATION_RESULTS\run-id" "C:\TavoraQA\automated-results.zip" --confirm-synthetic
   Destination parent must exist and destination must not exist. Inspect contents before sharing: raw logs can include local paths or other sensitive values. No automatic redaction. Only summary, named logs and browser report JSON are included. No databases, screenshots, UAT attachments, or source files. Keep original run folder and screenshots for further review.
5. Verify archive: QA_EVIDENCE_RC108.cmd verify-bundle "C:\TavoraQA\automated-results.zip". A consistent archive is not a PASS certificate. DIAGNOSTIC_ONLY can include failed/blocked/incomplete evidence. A full PASS requires RC102 audit and human review.
6. Follow README_RC102_START_HERE.txt for actual independent UAT and closeout. External acceptance and commercial gate remain open.
