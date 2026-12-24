TAVORA BETA 0.1 RC102 — QA closeout addendum; application baseline RC96 unchanged
1. Extract into a NEW folder. Run AUDIT_RC102_CLOSEOUT.cmd to verify the inherited RC96 distribution, its historical run, and the RC102 addendum. Exit 2 is expected before external QA.
2. Run CHECK_TAVORA_RC96.cmd then START_TAVORA_RC96.cmd for synthetic evaluation. These launchers intentionally retain RC96 names; no source changes.
3. Windows final automated QA: RUN_RC96_VALIDATION.cmd --full --browser. See README_RC96_START_HERE.txt and release/rc96/OPERATOR_GUIDE.md. Do not use real data or money.
4. Initialize an external independent UAT folder: AUDIT_RC102_CLOSEOUT.cmd --init-uat "C:\TavoraQA\pilot-01". Keep original package files unchanged.
5. Run actual pilot cases, complete pilot.csv, and attach sanitized evidence to evidence/. Use Get-FileHash -Algorithm SHA256 for each evidence file. NOT_RUN remains open. Do not invent evidence.
6. Audit outputs together: AUDIT_RC102_CLOSEOUT.cmd --run "C:\path\RC96_VALIDATION_RESULTS\run-id" --uat "C:\TavoraQA\pilot-01". Exit 0 means artifacts consistent and ready for human review, never release approval. Exit 1 invalid; exit 2 pending.
7. Commercial HOLD, formal acceptance NOT_RUN. No real delivery integration, historical migration, production reversal or hardware/native certification. No source feature expansion before actual blocker.
