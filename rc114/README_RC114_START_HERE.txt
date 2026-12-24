TAVORA RC114 - one-command local synthetic beta QA; application baseline RC96 unchanged.
Extract to a NEW folder, then open Command Prompt in that folder. Use synthetic data only.
Run once (destination parent must exist; use a NEW folder outside the extracted package):
  RUN_FINAL_QA_RC114.cmd "%USERPROFILE%\Tavora-QA-01" --confirm-synthetic
Optional package-only smoke check (does not run regression or browser):
  RUN_FINAL_QA_RC114.cmd "%USERPROFILE%\Tavora-Package-01" --mode package --confirm-synthetic
The full command verifies the package, checks dependencies and all three browser loopback probes, and stops before regression if prerequisites are blocked. It then runs the unchanged RC96 runner in a manifest-only isolated stage. See handoff.json, preflight.json, runner-console.log and runner-results in your external destination. The runner has its own temporary copy; allow additional disk space. Preserve local-stage if interrupted or validation fails. Do not share local-stage, raw profiles or databases. Do not disable browser security restrictions.
If you want to share a result, inspect the raw logs first, then run (choose a new ZIP path):
  QA_EVIDENCE_RC108.cmd export-run "%USERPROFILE%\Tavora-QA-01\runner-results" "%USERPROFILE%\Tavora-QA-01.zip" --confirm-synthetic
This is a separate opt-in export and is not redacted. Keep screenshots locally for review.
For independent UAT and closeout see README_RC102_START_HERE.txt; use the external runner-results path for --run. No external QA is claimed by this package. Commercial HOLD; formal acceptance NOT_RUN. Stop routine version bumps unless actual defects or external QA results justify changes.
