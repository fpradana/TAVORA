TAVORA BETA 0.1 RC30 | SCOPE & FINANCIAL GAP REVIEW

Read release/rc30/SCOPE_AND_BUSINESS_DATE.md before using this package.
App FIX1 unchanged. RC30 is an internal synthetic web candidate, not a release
approval. Financial cutoff gap QA-X-022 confirmed; real-money usage HOLD.
Start via START_TAVORA_RC30.cmd (verify RC30 manifest, then existing pilot).
RUN_RC30_VALIDATION.cmd validates package, inherited evidence, isolated tests.
Use --mode package for byte/evidence only or --mode full for inherited RC24
and downstream validation. Master QA remains RUN_MASTER_QA_RC15.cmd.
PASS of diagnostic means reproduction, not resolution. Formal and pilot
acceptance remain NOT_RUN. Never point these QA scripts at production data.
Windows launcher and browser rechecks require final Windows validation.
