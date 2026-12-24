# TAVORA RC12 — Panduan pilot web lokal

## Batasan dan persiapan
- Hanya data sintetis pada localhost; tanpa LAN, printer fisik, native Android/iOS, pembayaran nyata, atau hosting publik.
- Ekstrak folder baru, jalankan `RUN_RC12_VALIDATION.cmd` ketika pengujian distribusi dijadwalkan. Kegagalan atau BLOCKED harus dicatat, bukan dilewati sebagai PASS.
- Mulai demo melalui `START_TAVORA_RC12.cmd`. Baca kredensial demo di file lokal yang dihasilkan aplikasi. Jangan mengirim file kredensial, token, atau database kepada reviewer.

## Urutan demonstrasi
| Tahap | Pemeran | Bukti yang diperiksa |
|---|---|---|
| Menu dan cart | Customer | Nama menu, jumlah, pilihan, total dan status permintaan |
| Buka shift dan menerima pesanan | Kasir | Shift aktif, satu tagihan, item dan total sesuai |
| Menyiapkan hingga menyajikan | Kitchen, waiter | PREPARING, READY, SERVED sesuai peran |
| Pembayaran simulasi dan handover | Kasir, owner/manager | Tolak kurang bayar, satu struk, rekonsiliasi dan persetujuan terpisah |
| Back office | Owner, buyer, inventory | Hak akses, pembelian, stok, invoice, jurnal dan laporan |
| Recovery | Host | Shutdown normal, preflight dan backup/restore ke direktori baru |

## Catatan acceptance dan bug
Salin `release/PILOT_TESTER_COPY.csv` ke lokasi di luar paket. Gunakan tindakan dan expected result asli, bukan ringkasan tabel di atas. Catat hasil nyata, tester, waktu, environment dan bukti yang telah disanitasi. Pisahkan defect dari keterbatasan mesin, dan bedakan P0 blocker dari feedback usability. Jangan beri PASS untuk test yang tidak dieksekusi. P15 (keterbacaan cetak browser) dan P41 (usability/signoff) memerlukan penilaian manusia. Enam kasus LAN/native dikecualikan hanya untuk scope pilot lokal; 60 kasus lain tetap wajib. Jika kasus wajib belum selesai, status HOLD.

## Jika startup gagal
- Node: cek `node -v`; Node 26.x atau 22.x >=22.13. Jangan downgrade otomatis.
- Port: bila 4310 dipakai, tutup instance TAVORA lama secara normal dan periksa ulang. Jangan mematikan proses yang tidak dikenali.
- Manifest: ekstrak ulang dari ZIP yang terverifikasi. Jangan mematikan pemeriksaan integritas.
- Data atau lock: jangan hapus lock, reset profil, atau menimpa database. Gunakan prosedur recovery terdokumentasi di app/docs/EA312_RELEASE_HANDOFF.md dan panduan EA290.
- QA: kompres hanya folder run yang relevan setelah meninjau isi untuk data pribadi/rahasia. Jika browser tidak terpasang atau symlink dibatasi, laporkan BLOCKED atau FAIL sesuai hasil, bukan PASS.

## Keputusan rilis
RC12 adalah kandidat distribusi untuk acceptance, bukan otorisasi penggunaan komersial. Bukti lama tetap relevan untuk source FIX1 identik, tetapi tidak mengesahkan launcher baru atau independent UAT. Peninjauan manusia tetap diperlukan.
