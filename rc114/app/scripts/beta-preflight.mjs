// Read-only host preflight. The real launcher still reserves the port atomically.
import {existsSync,readFileSync,readdirSync,lstatSync,accessSync,constants} from 'node:fs';
import {createServer} from 'node:net';
import {DatabaseSync} from 'node:sqlite';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {inspectPathChain,inspectOwnedFiles} from './beta-file-safety.mjs';
export function inspectData(dir){
 try{
  dir=inspectPathChain(dir);
  if(!existsSync(dir)){let parent=dirname(resolve(dir));while(!existsSync(parent)&&dirname(parent)!==parent)parent=dirname(parent);if(!lstatSync(parent).isDirectory())return {status:'BLOCKED',detail:'Parent folder bukan direktori biasa.'};accessSync(parent,constants.W_OK);return {status:'READY_NEW',detail:'Folder data belum ada; launcher akan membuatnya.'};}
  if(!lstatSync(dir).isDirectory())return {status:'BLOCKED',detail:'Path data bukan direktori biasa.'};
  accessSync(dir,constants.W_OK);const names=readdirSync(dir);if(names.includes('RUNNING.lock'))return {status:'BLOCKED',detail:'RUNNING.lock ditemukan. Hentikan server atau periksa stale lock; jangan hapus otomatis.'};
  inspectOwnedFiles(dir);
  if(!names.length)return {status:'READY_NEW',detail:'Folder kosong.'};
  const required=['BETA_LOCAL_STATE.json','control.sqlite','OPERATOR_LOCAL.json','OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json'];
  if(!required.every(f=>names.includes(f)&&lstatSync(join(dir,f)).isFile()))return {status:'BLOCKED',detail:'Folder berisi data asing atau setup belum lengkap. Pertahankan semua data.'};
  const marker=JSON.parse(readFileSync(join(dir,required[0]),'utf8'));
  if(!marker||marker.status!=='READY'||marker.scope!=='SYNTHETIC_ONLY'||(marker.profile!==undefined&&marker.profile!=='CLEAN'))return {status:'BLOCKED',detail:'Marker bukan READY/SYNTHETIC_ONLY. Jangan reset otomatis.'};
  return {status:'READY_EXISTING',profile:marker.profile==='CLEAN'?'CLEAN':'DEMO',detail:'File dan marker tersedia. Preflight ini tidak memeriksa integritas isi SQLite.'};
 }catch(e){const codes={BETA_DIRECTORY_NOT_REGULAR:'Path atau parent bukan direktori biasa.',BETA_UNSAFE_DATA_FILE:'File data tertaut atau bukan file biasa.',BETA_INTERRUPTED_METADATA_WRITE:'File .next ditemukan; kemungkinan penulisan metadata terputus.'};return {status:'BLOCKED',detail:(codes[e.message]??'Direktori atau marker tidak dapat diperiksa.')+' Jangan ubah data.'};}
}
export async function inspectPort(port=4310,host='127.0.0.1'){const server=createServer();return new Promise(done=>{server.once('error',e=>done({status:'BLOCKED',detail:'Port '+port+' tidak tersedia ('+e.code+').'}));server.listen(port,host,()=>server.close(()=>done({status:'READY',detail:'Port '+port+' tersedia saat pemeriksaan; launcher tetap harus menguncinya.'})));});}
export async function preflight(dir,port=4310){let sqlite;try{const db=new DatabaseSync(':memory:');try{sqlite=db.prepare('SELECT 1 AS ok').get().ok===1;}finally{db.close();}}catch{sqlite=false;}const [major,minor]=process.versions.node.split('.').map(Number);const version=(major===22&&minor>=13)||major===26;const data=inspectData(dir),listener=await inspectPort(port);return {node:process.version,sqlite,versionSupported:version,data,listener,status:version&&sqlite&&data.status!=='BLOCKED'&&listener.status==='READY'?'READY':'BLOCKED'};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const args=process.argv.slice(2);if(args.length>1){console.error('Usage: beta-preflight.mjs [DATA_DIRECTORY]');process.exitCode=1;}else{const dir=args.length?resolve(args[0]):fileURLToPath(new URL('../demo-data/beta-restaurant-demo/',import.meta.url));const result=await preflight(dir);console.log('TAVORA beta preflight (read-only)\n'+JSON.stringify(result,null,2));process.exitCode=result.status==='READY'?0:1;}}
