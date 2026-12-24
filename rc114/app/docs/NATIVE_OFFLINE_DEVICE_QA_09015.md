# Device acceptance runbook (all NOT_RUN)
Use synthetic data only. Save logcat, screenshots with credentials redacted, local/backend counts and owner journal report. Never expose key material or bearer tokens. Do not reset data during pending sales. These cases supplement the original 186 acceptance scenarios, not replace them.

| ID | Device action | Expected evidence | Status |
|---|---|---|---|
| N01 | Install development APK and login via ADB reverse | App loads without JS/native errors; correct merchant/device | NOT_RUN |
| N02 | Attempt offline route with waiter/shared device | No local sale or unauthorized grant | NOT_RUN |
| N03 | Dedicated CASH first online open | Matching grant/catalog, public key registration, private key absent in logs | NOT_RUN |
| N04 | Disconnect actual data path after login | Opening shift and local sale available while live session valid | NOT_RUN |
| N05 | Select recipe beyond stock or quota | Inline/visible rejection, no payment/outbox change | NOT_RUN |
| N06 | Cancel unpaid order then create replacement | Quota restored, cancellation evidence retained | NOT_RUN |
| N07 | Kill app while a paid outbox event pending | After online login, same DB/key and sale recovered; no duplicate | NOT_RUN |
| N08 | Attempt offline login after process death | Denied, explicit online login needed | NOT_RUN |
| N09 | Close shift with open order or below float | Rejected, no premature close | NOT_RUN |
| N10 | Network drops after server commits push | Pending retained, exact retry gets acknowledgement | NOT_RUN |
| N11 | Close shift, sync, seal and replay closing | One server sale, one COGS journal, no duplicate close | NOT_RUN |
| N12 | Verify manager handover | Cash/variance match physical count; balanced ledger | NOT_RUN |
| N13 | Expire session while disconnected | Subsequent local mutation blocked; evidence retained | NOT_RUN |
| N14 | Missing key or restored key without matching DB (separate disposable device only) | Fail closed; no new sale | NOT_RUN |
| N15 | iOS development build and repeat N01–N14 | Same behavior, Keychain availability checked | NOT_RUN |
