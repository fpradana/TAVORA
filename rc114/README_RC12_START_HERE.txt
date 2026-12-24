TAVORA BETA 0.1 - RC12 | WEB PILOT CANDIDATE
=================================================
Khusus evaluasi web lokal (localhost), data sintetis. Bukan rilis komersial.
Gunakan Node 26.x yang sudah terpasang atau Node 22.x >=22.13. Tidak perlu npm install.

UNTUK FAUZAN / PENGUJI (ketika siap, tidak perlu tes sekarang)
1. Ekstrak ke folder baru yang pendek dan writable, misalnya D:\TAVORA_RC12.
   Jangan timpa FIX1/RC7; jangan salin database restoran asli.
2. Jalankan RUN_RC12_VALIDATION.cmd (Python 3 + Playwright seperti kit sebelumnya).
   Jika dependency belum ada: SETUP_QA_OPTIONAL.cmd, atau set TAVORA_QA_PYTHON
   ke python.exe lingkungan QA lama. Tidak perlu mengunduh browser lagi bila tersedia.
   Default menjalankan 20 kelompok Node/TAP + 3 integritas + 1 browser group.
   Hasil tersimpan di RC12_VALIDATION_RESULTS\<run-id>. Kirim ZIP satu folder run.
   Opsi teknis: --mode package hanya integritas; --mode browser hanya integritas
   dan browser tambahan. Hasil mode terbatas BUKAN full validation.
   Windows symlink tests memerlukan izin yang sudah digunakan pada FIX1.
3. START_TAVORA_RC12.cmd untuk demo lokal. Ikuti READY URL, biasanya
   http://127.0.0.1:4310/beta. Gunakan akun demo dari file lokal
   app\demo-data\beta-restaurant-demo\OPS_DEMO_LOCAL.json (setelah startup).
   Jangan membagikan password, token, database atau isi file tersebut.
4. Hentikan dengan Ctrl+C. Jika port dipakai, tutup instance lama secara normal;
   jangan hentikan proses lain tanpa mengenalinya. Jangan reset data untuk mengatasi error.
5. RUN_MASTER_QA_RC12.cmd adalah pengujian master v41 opsional (87 checks lama).
   Tidak otomatis dijalankan oleh validator RC12. Seluruh 1.384 pemeriksaan FIX1
   sebelumnya adalah evidence historis, bukan hasil run RC12.
6. Penerimaan pengguna: lihat release\rc12\PILOT_HANDOFF_ID.md dan salin
   release\PILOT_TESTER_COPY.csv ke luar paket sebelum mengedit.
   REVIEW_PILOT_ACCEPTANCE.cmd hanya memeriksa struktur, bukan menyetujui rilis.

Semua data pengujian otomatis baru dibuat di folder sementara. Launcher normal
membuat profil demo di folder app. Jangan pakai data operasional sungguhan.
RC12 mempertahankan seluruh byte RC7 & FIX1. Manifest checksum bukan signature.
Launcher fisik Windows dan 3 tes browser baru belum tervalidasi; commercial HOLD.
