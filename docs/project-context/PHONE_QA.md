# Phone-only manual QA (synthetic)

## Primary: standalone QA APK (`id.tavora.standaloneqa`)
No server, Termux or laptop. CI artifact `tavora-standalone-qa-apk` (job "Build Android QA APKs").

1. Download the artifact zip on the phone, extract, install `tavora-standalone-qa.apk`.
2. `Aktifkan perangkat QA` -> `Kasir QA` -> set an 8-digit PIN.
3. `Shift` -> opening cash -> `Buka shift`; `Penjualan` -> add recipes -> `Simpan pesanan lokal` -> `Pilih tagihan` -> cash -> `Catat pembayaran tunai`.
4. Close and reopen the app: log in as `Kasir QA` with the same PIN; data persists.
5. `Manajer QA` / `Pemilik QA`: own PIN, read-only sales summary.

Limits: cashier is the only operational role (existing offline architecture); no sync, waiter, kitchen or owner web. PIN access lasts 8 h (`Atur ulang PIN QA` renews it, data kept). One shift per install; after closing it, clear app data to start over (erases QA data). Quota 500 sales / Rp100.000.000 and finite synthetic stock.

Isolation: separate package; refused for production config; authority and fixture are excluded from other bundles (checked by `expo export`).

**NOT_RUN:** standalone APK on a physical device.

## Secondary (developer only): lab backend on the phone
`tools/phone-qa/start.sh` in Termux, for the loopback Offline/Shared QA APKs. Rejected by the owner as the primary QA route.
