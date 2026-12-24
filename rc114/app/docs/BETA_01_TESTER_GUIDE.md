# TAVORA Beta 0.1 Web — Panduan early access lokal

Status: kandidat preview sintetis terbatas. Gunakan untuk feedback, bukan operasional nyata. Windows launcher, akses browser langsung dan printer fisik harus diverifikasi oleh host. Android/iOS belum tersedia. Tidak mengubah metadata runtime native (0.90.27). Tidak ada penggunaan LAN/internet publik. Akses dari komputer yang menjalankan server saja.

## Jalankan
Ikuti MULAI_BETA.txt. Buka setiap peran dalam tab terpisah melalui /beta. Owner/Manager memakai back office, WAIT/CASH/KIT memakai operasional. Gunakan akun lokal yang dibuat launcher, bukan contoh kredensial dari versi lama. Jangan bagikan kredensial, token, database, log mentah atau screenshot yang memuat rahasia.

## Skenario uji pertama (fresh demo)
| ID | Peran | Langkah | Ekspektasi |
|---|---|---|---|
| B01 | Host | Start launcher dan buka /beta | Landing tampil, tautan workspace benar |
| B02 | Owner | Login, periksa menu dan stok | Menu tersedia; data demo terlihat |
| B03 | CASH | Buka shift Rp50.000 | Shift aktif; nominal negatif ditolak |
| B04 | WAIT | Pesan dua nasi goreng tanpa modifier, meja 01, 2 tamu | Permintaan menunggu kasir; form kosong ditolak |
| B05 | CASH | Terima permintaan | Tagihan muncul, bayar belum tersedia sampai disajikan |
| B06 | KIT | Mulai memasak lalu siap | Status dapur berubah |
| B07 | WAIT | Tandai disajikan | Pesanan siap dibayar |
| B08 | CASH | Coba bayar Rp100, lalu Rp100.000 | Rp100 ditolak; total Rp80.850, kembalian Rp19.150 |
| B09 | CASH | Detail struk, cetak salinan 58/80 mm atau Save as PDF | Nominal sama, tanpa pembayaran baru |
| B10 | CASH | Hitung/tutup shift Rp130.850 | Selisih nol, shift ditutup |
| B11 | Owner, MGR | Owner ajukan handover Rp80.850, Manager setujui | Maker tidak bisa menyetujui sendiri; drawer Rp0, treasury Rp80.850 |
| B12 | Host | Stop server normal, jalankan lagi | Struk dan laporan tetap ada, akun tidak dibuat ulang |
| B13 | KIT | Coba akses /ops/cashier | Ditolak oleh kontrol peran |
| B14 | Host | Matikan koneksi internet eksternal tanpa menghentikan server | Web lokal masih dapat diuji selama loopback dan server hidup; tidak menguji offline native |

Angka berlaku hanya pada demo baru tanpa transaksi lain dan konfigurasi standar. Jangan mengulang pembayaran dengan ID baru jika hasil belum pasti: gunakan Pemulihan operasi. Jangan menghapus browser storage atau database ketika ada command tertunda. Jika muncul kegagalan penyimpanan, pertahankan keranjang, selesaikan pemulihan sesuai pesan UI.

## Pemulihan instalasi
Port sibuk: launcher sekarang mengikat port sebelum memulai provisioning. Hentikan program pemilik port secara normal, ulangi launcher pada folder sama. Untuk setup yang gagal setelah provisioning dimulai, marker tetap incomplete; pertahankan data dan laporkan pesan error. Jangan paksa reset. Jika lock tertinggal, ikuti prosedur aman PREP 01 (pastikan tidak ada proses aktif, backup offline, lalu hanya hapus stale lock). Jangan downgrade database. Backup berisi rahasia lokal, bukan bahan feedback.

## Feedback
Gunakan BETA_FEEDBACK_TEMPLATE.csv. Isi ID skenario, hasil PASS/FAIL/BLOCKED, langkah reproduksi, ekspektasi dan hasil aktual; sertakan screenshot yang sudah disamarkan. Prioritas: P0 transaksi hilang/ganda, akses tidak sah, nominal salah; P1 alur inti tidak bisa selesai; P2 UX mengganggu; P3 saran. Hentikan pengujian mutasi jika P0 ditemukan. Pengujian belum dijalankan oleh tester saat file ini dibuat.
