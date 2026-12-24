# Early Access 01 — distribusi tester web lokal

Tidak menambah fitur POS. Paket untuk simulasi data sintetis setelah smoke test host Windows; bukan production, bukan APK. Runtime native dan skema tetap seperti PREP 04. Node 22.x >=22.13 dibutuhkan, tidak perlu npm install.

## Tester baru
Ekstrak ke folder yang dapat ditulis. Jalankan RUN_BETA_LOCAL.cmd dan buka http://127.0.0.1:4310/beta. Baca MULAI_BETA.txt. Setiap tester menggunakan komputer dan database lokal sendiri. Jangan bagikan akun atau database. Feedback menggunakan docs/BETA_FEEDBACK_TEMPLATE.csv, bukan log mentah atau file kredensial. Node SQLite masih experimental pada baseline ini.

## Update dari kandidat sebelumnya tanpa kehilangan data
1. Selesaikan pembayaran/pemulihan command, tutup semua tab, stop server lama dengan Ctrl+C dan pastikan sudah berhenti. Jangan hapus browser storage jika command masih pending. Jangan downgrade.
2. Ekstrak ZIP baru ke folder berbeda. Buka CMD di folder source baru. Contoh berikut mengasumsikan folder lama C:\TAVORA\candidate dan folder tujuan backup yang belum ada (parent C:\TAVORA sudah ada).

```bat
node scripts\beta-data.mjs backup "C:\TAVORA\candidate\demo-data\beta-local" "C:\TAVORA\backup01"
node scripts\beta-data.mjs verify "C:\TAVORA\backup01"
node scripts\beta-local.mjs --existing-data "C:\TAVORA\candidate\demo-data\beta-local"
```

Perintah terakhir tidak melakukan provisioning baru jika path salah. Gunakan path data yang sama untuk setiap start. Jangan jalankan server lama dan baru bersamaan. Port 4310 tetap. Backup menggunakan snapshot SQLite dengan pengecekan integritas dan checksum, serta menyertakan kredensial lokal; simpan privat di drive lokal dengan izin akses terbatas, jangan unggah atau kirim. Checksum mendeteksi perubahan tidak disengaja, bukan tanda tangan autentikasi. Windows ACL tidak dikonfigurasi otomatis.

## Restore untuk recovery sintetis
Hentikan server dan semua pengujian, pastikan tidak ada command/penjualan offline tertunda. Restore hanya ke direktori baru (parent sudah ada). Contoh:

```bat
node scripts\beta-data.mjs restore "C:\TAVORA\backup01" "C:\TAVORA\restored01"
node scripts\beta-local.mjs --existing-data "C:\TAVORA\restored01"
```

Login ulang diperlukan. Restore tidak memindahkan browser storage, SecureStore, data terminal native, atau perubahan setelah snapshot. Jangan menjalankan salinan asal dan restore secara paralel, jangan menggunakan restore untuk rekonsiliasi transaksi riil. Tidak ada auto overwrite. Stale lock perlu inspeksi manual; jangan hapus ketika proses aktif. Backup/restore tidak memperbaiki setup incomplete.

## Evidence dan release gate
QA_BETA_EARLY_ACCESS_DATA.log menguji launch/backup/restore SQLite, shift dan otorisasi sesi, checksum, path yang salah, lock server dan destination. RUN_BETA_CRITICAL_QA.cmd mencakup test baru. Bukti browser PREP 04 adalah historis dan tidak dijalankan ulang pada paket ini. Windows smoke, printer fisik, build Android dan 186 formal acceptance belum dilakukan. Jangan menyebut paket production-ready. Gunakan checklist WINDOWS_SMOKE_TEST.txt sebelum distribusi terbatas.
