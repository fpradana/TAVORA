TAVORA BETA 0.1 RC60 - Production batch candidate

Use a fresh folder. Never overwrite or downgrade a profile after production postings.
START_TAVORA_RC60.cmd verifies package bytes and starts the synthetic local pilot.
RUN_RC60_VALIDATION.cmd runs focused production, reservation, finance and inventory tests on a disposable copy.
RUN_RC60_VALIDATION.cmd --full --browser runs registered regression plus the new production browser checks. Browser checks require Playwright; earlier browser suites and Windows acceptance remain separate gates.
Production UI: sign into /owner with owner, manager or inventory role; choose Produksi under Persediaan. Master ingredients must exist first. Owner/manager create recipes; inventory can post batches. Actual material quantities are entered in base units.
No actual money or personal customer data. Commercial use remains HOLD.
