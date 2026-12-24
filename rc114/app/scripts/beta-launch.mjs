// EA36: dependency-free safe launch orchestration, no firewall or install changes.
import {networkInterfaces} from 'node:os';
import {resolve} from 'node:path';
import {readExistingCredentials} from './beta-existing-scope.mjs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {preflight,inspectPort} from './beta-preflight.mjs';
import {startBeta} from './beta-local.mjs';
import {privateIPv4} from '../apps/unified-lab/customer-lan.mjs';
const defaultDir=fileURLToPath(new URL('../demo-data/beta-restaurant-demo/',import.meta.url));
export function parseLaunch(args){
 const opts={check:false,open:false,lan:null,existingOnly:false,clean:false,customerOrders:false,manualLogin:false,quickLogin:false,dir:defaultDir};const seen=new Set();
 for(let i=0;i<args.length;i++){
  const a=args[i];if(seen.has(a))throw Error('ARGUMENT_DUPLICATE');seen.add(a);
  if(a==='--check')opts.check=true;
  else if(a==='--open')opts.open=true;
  else if(a==='--manual-login')opts.manualLogin=true;
  else if(a==='--quick-demo-login')opts.quickLogin=true;
  else if(a==='--customer-orders')opts.customerOrders=true;
  else if(a==='--lan'){const ip=args[++i];if(!privateIPv4(ip))throw Error('LAN_PRIVATE_IPV4_REQUIRED');opts.lan=ip;}
  else if(a==='--clean'){const p=args[++i];if(!p||!p.trim()||p.startsWith('--'))throw Error('DATA_DIRECTORY_REQUIRED');opts.dir=resolve(p);opts.clean=true;}
  else if(a==='--existing-data'){const p=args[++i];if(!p||!p.trim()||p.startsWith('--'))throw Error('DATA_DIRECTORY_REQUIRED');opts.dir=resolve(p);opts.existingOnly=true;}
  else throw Error('ARGUMENT_UNKNOWN');
 }
 if(opts.quickLogin&&(opts.manualLogin||opts.clean||opts.existingOnly||opts.lan))throw Error('QUICK_LOGIN_REQUIRES_LOCAL_DEMO');
 if(opts.customerOrders&&(!opts.lan||!opts.clean&&!opts.existingOnly))throw Error('CUSTOMER_SERVICE_REQUIRES_PROFILE_AND_LAN');if(opts.clean&&opts.existingOnly)throw Error('CLEAN_PROFILE_CONFLICT');if(opts.check&&opts.open)throw Error('CHECK_CANNOT_OPEN_BROWSER');return opts;
}
export function localPrivateIPs(interfaces=networkInterfaces()){
 return [...new Set(Object.values(interfaces).flat().filter(x=>x&&!x.internal&&privateIPv4(x.address)).map(x=>x.address))].sort();
}
export async function launchCheck(opts,{staffPort=4310,lanPort=4311,interfaces=networkInterfaces()}={}){
 const base=await preflight(opts.dir,staffPort);const ips=localPrivateIPs(interfaces);
 const lan=opts.lan?(!ips.includes(opts.lan)?{status:'BLOCKED',detail:'IPv4 bukan alamat adapter privat pada komputer ini.'}:await inspectPort(lanPort,opts.lan)):null;
 const existingOK=!opts.existingOnly||base.data.status==='READY_EXISTING';
 const profileOK=base.data.status!=='READY_EXISTING'||base.data.profile==='CLEAN'||(!opts.clean&&!opts.customerOrders);
 // Match startup's credential metadata validation before any launch mutation.
 let metadataOK=true;
 if(base.data.status==='READY_EXISTING'){
  try{readExistingCredentials(opts.dir,base.data.profile==='CLEAN');}catch{metadataOK=false;}
 }
 // Web pilot compatibility candidate: Node 22 baseline or Node 26 host acceptance.
 const supportedMajor=base.versionSupported;
 return {...base,platform:process.platform,architecture:process.arch,lan,existingOK,profileOK,metadataOK,supportedMajor,status:base.status==='READY'&&existingOK&&profileOK&&metadataOK&&supportedMajor&&(!lan||lan.status==='READY')?'READY':'BLOCKED'};
}
export function advice(code){
 const hints={EADDRINUSE:'Port sudah dipakai. Hentikan TAVORA lama dengan Ctrl+C atau periksa proses pemilik port. Jangan hentikan proses acak.',EADDRNOTAVAIL:'IP tidak tersedia di komputer ini. Cek ipconfig dan adapter Wi-Fi/Ethernet.',EACCES:'Akses ditolak. Ekstrak ke folder milik pengguna, bukan Program Files; jangan menjalankan sebagai administrator.',EPERM:'Akses ditolak. Periksa izin folder dan antivirus tanpa mematikan proteksi.',ENOSPC:'Storage tidak cukup. Kosongkan ruang tanpa menghapus data TAVORA.',BETA_ALREADY_RUNNING_OR_STALE_LOCK:'RUNNING.lock ada. Pastikan proses lama benar-benar berhenti; backup sebelum penanganan lock.',BETA_SETUP_INCOMPLETE_PRESERVE_DATA:'Setup/data tidak lengkap. Jangan reset atau hapus. Backup folder dan gunakan folder demo baru.',BETA_DIRECTORY_NOT_EMPTY:'Folder tidak kosong. Gunakan folder baru; jangan overwrite data.',BETA_EXISTING_DATA_NOT_FOUND:'Data lama tidak ditemukan; tidak membuat database pengganti.',BETA_DIRECTORY_NOT_REGULAR:'Gunakan direktori biasa, bukan symlink atau junction.',BETA_UNSAFE_DATA_FILE:'File data tertaut atau tidak reguler. Jangan buka SQLite; hubungi supervisor.',BETA_INTERRUPTED_METADATA_WRITE:'Metadata .next tertinggal. Pertahankan semua file dan konsultasikan prosedur recovery.',LAN_PRIVATE_IPV4_REQUIRED:'Gunakan IPv4 privat dari ipconfig; bukan IP publik atau localhost.',BETA_CREDENTIAL_SCOPE_MISMATCH:'Metadata akun tidak cocok. Pertahankan database dan gunakan backup yang lengkap.',QUICK_LOGIN_REQUIRES_LOCAL_DEMO:'Quick login hanya untuk demo localhost yang dipilih eksplisit.'};
 return hints[code]??'Jangan hapus data. Jalankan CHECK_BETA_ENV.cmd, catat kode error, dan konsultasikan docs/EA300_PILOT_FREEZE.md.';
}
function printCheck(c){console.log('TAVORA EA300 | '+c.platform+' '+c.architecture+' | '+c.node+' | SQLite '+(c.sqlite?'OK':'BLOCKED'));console.log('DATA: '+c.data.status+' — '+c.data.detail);console.log('STAFF: '+c.listener.status+' — '+c.listener.detail);if(c.lan)console.log('LAN: '+c.lan.status+' — '+c.lan.detail);if(!c.existingOK)console.log('Data lama wajib READY_EXISTING; tidak ada database baru yang dibuat.');if(!c.profileOK)console.log('Profil demo tidak dapat dikonversi menjadi clean atau memakai provisioning khusus clean.');if(!c.metadataOK)console.log('Metadata akun tidak cocok atau tidak valid. Pertahankan semua data; jangan reset.');if(!c.supportedMajor)console.log('Gunakan Node 22.x (minimal 22.13) atau Node 26.x untuk uji kompatibilitas web.');console.log('PREFLIGHT: '+c.status);}
async function main(){
 let rt,stop=false,closing=false;const shutdown=async()=>{stop=true;if(rt&&!closing){closing=true;try{await rt.close();console.log('Server berhenti dengan aman.');}catch{console.error('Shutdown tidak lengkap. Jangan hapus RUNNING.lock otomatis.');process.exitCode=1;}}};
 const signal=()=>{if(!stop)console.log('Penghentian diminta. Menyelesaikan startup/cleanup yang sedang berlangsung.');void shutdown();};
 process.on('SIGINT',signal);process.on('SIGTERM',signal);
 try{
  const opts=parseLaunch(process.argv.slice(2));const check=await launchCheck(opts);printCheck(check);if(check.status!=='READY'){process.exitCode=1;return;}if(opts.check||stop)return;
  console.log(opts.clean?'Memulai profil kosong sintetis; jangan tutup paksa terminal.':'Memulai profil sintetis; jangan tutup paksa terminal.');
  rt=await startBeta(opts.dir,{existingOnly:opts.existingOnly,clean:opts.clean,customerOrders:opts.customerOrders,premiumDemo:!opts.clean,liveDemo:!opts.clean,restaurantDemo:!opts.clean,demoLogin:opts.quickLogin&&!opts.clean&&!opts.existingOnly,customerLan:opts.lan?{host:opts.lan,port:4311}:null});
  if(stop){await shutdown();return;}
  console.log('READY — '+rt.base+'/beta');console.log('Data: '+opts.dir);console.log('Staff hanya localhost. Ctrl+C untuk berhenti.');
  if(rt.lanBase){console.log('CUSTOMER: '+rt.lanBase+'/customer');console.log('Kode akses: '+rt.lanAccessCode);console.log('HTTP privat tepercaya saja. Jangan bagikan kode atau buka port ke internet.');}
  if(opts.open&&process.platform==='win32'){const child=spawn('explorer.exe',[rt.base+'/beta'],{stdio:'ignore',windowsHide:true});child.on('error',()=>console.log('Buka URL READY secara manual.'));child.unref();}
 }catch(e){const code=String(e.code??e.message).split('\n')[0];console.error('START BLOCKED: '+code+'\n'+advice(code));process.exitCode=1;await shutdown();}
 finally{if(!rt||stop){process.off('SIGINT',signal);process.off('SIGTERM',signal);}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
