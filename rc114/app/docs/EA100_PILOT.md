# EA95–EA100 | Clean customer self-order pilot milestone

Baseline EA94. One consolidated package. No change to financial settlement algorithms, stock ledger, schema or paid dependencies.

## Scope by workstream
- EA95: explicit clean profile customer-service provisioning, with a dedicated WAIT user and WAITER device, random local-only credentials, owner authorization and quota enforcement. The two database rows and credentials are handled as one database transaction with a persisted PENDING intent; a retry verifies the original IDs and hashes before publishing READY. No automatic replacement of revoked credentials.
- EA96: expanded setup checklist and first-sale guidance in outlet profile; not a full provisioning wizard. Human staff, devices, categories, recipes and initial stock remain explicit setup.
- EA97: guide to stock receipt via existing authorized PO flow; no fabricated opening balance or new opening stock command, tax or operational policy editor.
- EA98: printable SVG label for individual table (400 x 510), separate from existing plain QR download. QR includes a local URL and table ID only; customer access code remains separate. No historical receipt customization or batch label sheet.
- EA99: targeted release gate review and fresh Android preflight; not complete independent feature parity/UAT audit.
- EA100: consolidated web pilot QA and package integrity. Production remains NO-GO.

## Opt-in, upgrade, disable
Default clean profile remains read-only. To opt in, use the CLI from MULAI_EA100.txt after a verified cold backup. Owner authentication is performed locally; generated service credentials in OPS_DEMO_LOCAL.json are confidential, never returned by public endpoints. PENDING is saved before database mutation, READY after commit; retry the same opt-in after an interrupted publication, preserving the same data directory. If an orphan `.next` file or conflict is reported, stop, back up, investigate; never blindly delete files or reset. Existing rich demo behavior is unchanged.

The clean localhost staff listener deliberately cannot submit or look up customer orders. Only the isolated LAN customer listener can submit, through existing code pairing, session ownership, rate limits, and same-origin checks. Dedicated service device revocation or membership role change prevents new ordering immediately. A configured service consumes one user and device quota; the setup count includes it. The service uses a WAIT capability, not owner/cashier credentials. Stop LAN listener by omitting `--lan` on the next launch. Backup preserves configuration; restore into new directory and revokes sessions. Do not run original and restored copies simultaneously. Plaintext local credentials and HTTP remain known pilot risks.

## Physical acceptance
The automated synthetic first sale creates all required staff/devices, imports catalog and ingredients, receives 2kg stock through PO, saves recipe, and submits from a session-scoped LAN customer listener. Duplicate submission and settlement are rejected or safely replayed; one Rp25,000 cash settlement, one receipt, and 1,900g stock remain. API tests cover restart/restore, provisioning interruption, authorization and revocation. An actual private-interface Linux smoke is separate from loopback test listener; no physical phone or Windows test. Browser QA uses injected assets and HTTP bridge. See docs/qa_ea100/RESULTS.md and release gates. QR label is decoded using independent decoder, not physical phone. No production or APK claim.
