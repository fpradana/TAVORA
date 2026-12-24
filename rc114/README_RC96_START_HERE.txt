TAVORA BETA 0.1 RC96 — final internal local synthetic candidate
1. Extract to a NEW folder, never overwrite existing data. Node 22.13+ (22.x) or 26.x. No npm install needed for local web.
2. Run CHECK_TAVORA_RC96.cmd; require MATCH and READY. Do not delete locks or DB on error.
3. Run START_TAVORA_RC96.cmd; keep terminal open, use generated credentials from data folder / OPS_DEMO_LOCAL.json. Separate browser profiles per role. Ctrl+C to stop.
4. For final QA, run SETUP_QA_OPTIONAL.cmd if Python Pillow/Playwright are absent (requires network), then RUN_RC96_VALIDATION.cmd --full --browser. Evidence in RC96_VALIDATION_RESULTS. --full alone does not run browser. Default runs 57 extended + 3 host tests, report-validator tests and integrity checks. --package-only checks bytes only.
5. Copy release/PILOT_TESTER_COPY.csv outside source, record actual independent UAT. See release/rc96/OPERATOR_GUIDE.md and RELEASE_GATE.md. No real data, money, provider or hardware certification. Commercial HOLD. Older launchers/evidence historical.
