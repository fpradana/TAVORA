TAVORA BETA 0.1 RC15 | PILOT WEB LOKAL
RC13: Review 21 gap pilot RC12, 8 file regression recheck.
RC14: 4 skenario browser tambahan: CSV jurnal, filter invoice, detail invoice,
      network external-block simulation. Pengujian fisik WAN tidak digantikan.
RC15: Paket distribusi kumulatif dan laporan per run.

Tidak perlu menjalankan testing sekarang. Ketika siap, ekstrak ke folder baru
misalnya D:\TAVORA_RC15. Jangan timpa kandidat lama atau gunakan data asli.
START_TAVORA_RC15.cmd: buka demo lokal menggunakan Node 26 yang sudah terpasang.
RUN_RC15_VALIDATION.cmd: 28 kelompok Node/TAP, 3 integritas, 2 kelompok browser.
--mode gap: delapan file regression tambahan dan browser RC15 saja.
--mode package: hanya integritas; bukan kelulusan penuh.
--mode browser: hanya integritas dan browser RC15.
RUN_MASTER_QA_RC15.cmd: opsional pengulangan master QA historis.
Python/Playwright menggunakan environment QA sebelumnya; SETUP_QA_OPTIONAL.cmd
hanya jika dependency belum tersedia. Simpan ZIP folder run terbaru dari
RC15_VALIDATION_RESULTS. Jangan unggah kredensial atau database asli.

Lihat release/rc15/review_21.csv dan local_validation.json. Semua acceptance
masih OPEN/NOT_RUN. Tidak ada perubahan source FIX1. 52 recheck adalah
regression lama; skenario browser baru belum lulus di Windows. Baca panduan
RC12 dan PILOT_HANDOFF_ID.md untuk onboarding. Commercial release HOLD.
