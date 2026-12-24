// Presentation only: never marks events ACKED or retries a mutation.
export function syncFeedback(result:unknown):string{
 if(!result||typeof result!=='object'||!('status' in result)||!('acked' in result)||typeof result.acked!=='number'||!Number.isSafeInteger(result.acked)||result.acked<0||result.acked>50)return 'Hasil sinkronisasi tidak dikenali. Muat ulang status sebelum melanjutkan.';
 const count=`${result.acked} event diterima. `;
 switch(result.status){
 case 'OK':return count+'Periksa antrean tersisa; kirim batch berikutnya bila diperlukan.';
 case 'IDLE':return 'Tidak ada event yang menunggu pengiriman.';
 case 'LOCAL_INTEGRITY_ERROR':return 'Integritas event lokal tidak sesuai. Hentikan sinkronisasi dan laporkan ke supervisor; jangan hapus data lokal.';
 case 'REFRESH_REQUIRED':return 'Status antrean telah berubah. Muat ulang sebelum mengirim batch berikutnya; tidak ada ACK baru yang dicatat oleh percobaan ini.';
 case 'BACKOFF':return 'Percobaan ulang belum diizinkan. Tunggu dan muat ulang status.';
 case 'RETRY_REQUIRED':return 'Respons belum terverifikasi. Event tetap tersimpan; coba ulang setelah koneksi pulih.';
 case 'AUTH_REQUIRED':return 'Akses online ditolak. Login online kembali; jangan reset data lokal.';
 case 'GAP':case 'CONFLICT':return count+'Urutan atau isi event bermasalah. Laporkan ke supervisor; jangan hapus data lokal.';
 default:return 'Hasil sinkronisasi tidak dikenali. Muat ulang status sebelum melanjutkan.';
 }
}
