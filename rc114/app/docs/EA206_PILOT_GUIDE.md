# TAVORA EA206 — Panduan pilot sintetis

Tujuan: memperoleh masukan penggunaan POS restoran dari calon pengguna pada data fiktif, bukan transaksi atau data pribadi sungguhan. Rilis ini **web closed pilot candidate**, bukan commercial production, bukan APK. Staff hanya pada localhost. Jangan meneruskan port, membuka firewall publik, atau membagikan kredensial dan database.

## 1. Instalasi tanpa cloud
1. Ekstrak ZIP baru pada folder milik pengguna. Jangan menimpa folder EA200. Gunakan Node 22.x minimal 22.13 (SQLite built-in). Python/Pillow diperlukan untuk Image Studio, bukan transaksi dasar. Jangan menginstal dependency tambahan hanya untuk web pilot.
2. PowerShell di folder hasil ekstrak: `./VERIFY_TAVORA.cmd`. Harus MATCH. Ini verifikasi byte, bukan tanda tangan distribusi. Jika berbeda, gunakan ekstrak baru.
3. `./CHECK_TAVORA.cmd` untuk memeriksa versi Node, marker direktori dan port 4310. READY bukan pemeriksaan isi SQLite atau jaminan startup; launcher mengunci port dan data kembali saat mulai.
4. `./START_TAVORA.cmd` untuk restoran demo yang diperkaya. Buka URL READY (localhost) bila browser tidak terbuka. Login manual adalah default. Jika hanya ingin mendemokan UI pada localhost yang dikendalikan tester, gunakan `./START_TAVORA.cmd --quick-demo-login`. Flag ini tidak kompatibel dengan clean, existing-data, LAN atau manual-login. Legacy RUN_BETA_*_DEMO.cmd tetap merupakan demo eksplisit dengan pengaturan sendiri.
5. Login biasa menggunakan tenant/outlet dan akun yang tersimpan lokal di OPS_DEMO_LOCAL.json pada direktori data yang dilaporkan terminal. Jangan mengirim file tersebut ke pihak lain. Akun owner untuk Back Office; CASH, WAIT, KIT untuk Operations. Gunakan tab berbeda; jangan berbagi sesi lintas role.

## 2. Profil kosong dan pemulihan data
- `./CHECK_TAVORA.cmd --clean "C:\TavoraData\pilot-ea206"`, lalu `./START_TAVORA.cmd --clean "C:\TavoraData\pilot-ea206"` untuk profil kosong sintetis. Siapkan staf, perangkat, meja, katalog, stok dan resep. Tidak ada seed transaksi demo. Persetujuan independen memerlukan akun manager/owner kedua yang berwenang.
- Existing data: hentikan server dengan Ctrl+C, buat snapshot terverifikasi, gunakan salinan disposable. `./START_TAVORA.cmd --existing-data "C:\TavoraData\pilot-copy"`. Quick login dinonaktifkan untuk existing-data. Tidak mengonversi profil demo ke clean.
- LAN pelanggan opsional pada jaringan privat tepercaya: `./START_TAVORA.cmd --clean "C:\TavoraData\pilot-lan" --lan 192.168.1.10 --customer-orders`. Ganti IP dengan alamat adapter privat komputer. Untuk profil clean yang sudah ada gunakan --existing-data, bukan membuat ulang. Customer URL/kode ditampilkan terminal; kode hanya diberikan ke tester. HTTP tidak terenkripsi. Jangan menguji dengan nama, telepon, pembayaran atau informasi pelanggan nyata. Staff tetap localhost.
- Browser operasional tetap membutuhkan server lokal yang berjalan. Putus WAN saja untuk menguji koneksi lokal; tidak sama dengan offline native.

## 3. UAT berbasis tugas
Isi EA206_UAT_MATRIX.csv pada salinan di luar source. Semua 44 skenario awal NOT_RUN. Catat PASS/FAIL/BLOCKED/NOT_RUN, perangkat, langkah aktual, severity dan bukti yang sudah disanitasi. Jangan menyalin token, kode akses, password, alamat privat, database atau data pribadi. Prioritaskan P01–P10, P14, P17, P20–P22 dan P23–P26 sebelum memperluas pengujian. Untuk perangkat fisik, P11–P13, P15–P16 dan P37–P39 memerlukan host/perangkat yang sesuai. P0: data hilang/duplikat, saldo salah, akses tidak sah, workflow inti terblokir; berhenti melakukan transaksi bila ditemukan. P1: fungsi penting terganggu, workaround terbatas. P2: usability/visual. Hasil sintetis otomatis tidak menggantikan persetujuan tester.

## 4. Backup dan rollback
Hentikan server; jangan menghapus RUNNING.lock secara otomatis. Contoh:
```
./BACKUP_TAVORA.cmd snapshot "C:\TavoraData\pilot-ea206" "C:\TavoraBackup\snapshot-ea206"
./BACKUP_TAVORA.cmd verify "C:\TavoraBackup\snapshot-ea206"
./BACKUP_TAVORA.cmd restore "C:\TavoraBackup\snapshot-ea206" "C:\TavoraData\restore-ea206"
```
Destinasi baru wajib belum ada. Restore mencabut sesi lama; perangkat offline harus divalidasi kembali. Backup mengandung rahasia lokal: jangan upload atau bagikan. Jika upgrade bermasalah, pertahankan database dan bukti; jalankan EA200 dengan restore snapshot sebelum upgrade, bukan downgrade database yang sudah berubah. Jangan menjalankan dua server pada data yang sama.

## 5. Gate sebelum commercial beta
- Independent UAT, Windows fisik, LAN HP dan isolasi, printer aktual, keamanan produksi, performa skala target, UX acceptance dan desain belum ditandatangani.
- Native Android: `./CHECK_ANDROID_READINESS.cmd`. Lockfile, SDK/JDK17 masih blocker di lingkungan QA. Ini bukan build. iOS belum diverifikasi.
- Laporan web mencakup data yang dimuat; bukan ekspor seluruh database. Migrasi keuangan terbatas pada cutover yang didukung; bank hanya pencatatan lokal, bukan integrasi. Payment elektronik produksi belum diterima.
- Feature review mencakup 67 ID baseline melalui register delta, 186 formal baseline cases tetap NOT_RUN. Jangan mengubah status menjadi PASS hanya karena related automated test lulus.

Untuk pemeriksaan struktur hasil UAT, jalankan `node scripts/ea206-uat-review.mjs "C:\TavoraUAT\hasil.csv"`. Laporan hanya menampilkan ID, jumlah status, dan kode masalah; tidak mencetak isi catatan atau bukti. Exit 1 = masih belum lengkap, exit 2 = data tidak valid, exit 0 = seluruh baris dilaporkan PASS dan wajib ditinjau manusia. Ini bukan tanda tangan acceptance. Tiga skenario tambahan P42–P44 mencakup login default, retry kode LAN, dan kombinasi opsi yang tidak diizinkan.

Kirim kembali matriks terisi dan screenshot/video yang sudah disanitasi, bukan file database atau kredensial.
