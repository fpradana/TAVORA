TAVORA BETA 0.1 RC36 - DEVELOPMENT CANDIDATE, NOT PRODUCTION
Start: START_TAVORA_RC36.cmd (new source, synthetic local pilot only).
Test: RUN_RC36_VALIDATION.cmd (8 business-date tests + 10 regression files).
Full Node regression: open CMD in this folder, RUN_RC36_VALIDATION.cmd --full.
Package only: RUN_RC36_VALIDATION.cmd --package-only.
Do not use older RC or master launchers against this new baseline; they bind FIX1 and are historical only.
Do not point this candidate at real-money databases. Existing default/legacy outlets retain original period behavior. Business-date v1 is explicit, owner-only, one-time activation on an unused outlet, before any operational activity. In an empty synthetic profile use owner > Profil outlet > Hari operasional. Select Indonesian timezone and cutoff minutes, type AKTIFKAN. Existing populated outlets cannot be reclassified. An activated unified profile has version 11 and cannot be opened by old RC30. Back up first; never downgrade an activated profile.
Windows/Node 26 validation, direct browser, independent UAT, all formal acceptance, existing-ledger conversion and external/native hardware remain OPEN. No scope waivers approved. See release/rc36/BUSINESS_DATE_POLICY.md.
