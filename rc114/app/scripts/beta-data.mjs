// Local synthetic beta only. A backup contains credentials. Never send it as feedback.
import {existsSync, mkdirSync, openSync, closeSync, unlinkSync, readFileSync, writeFileSync, copyFileSync, chmodSync, rmSync, lstatSync, realpathSync} from 'node:fs';
import {resolve, join, dirname, relative, isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {snapshot, verify, restore} from '../apps/unified-lab/backup.mjs';
const extras=['BETA_LOCAL_STATE.json','OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json'];
const core=['control.sqlite','OPERATOR_LOCAL.json','manifest.json'];
const manifest='beta-backup.json';
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
function regular(p){if(!lstatSync(p).isFile())throw Error('BETA_UNSAFE_FILE');return p;}
function load(dir,name){return JSON.parse(readFileSync(regular(join(dir,name)),'utf8'));}
function ready(dir){const m=load(dir,extras[0]),o=load(dir,extras[1]),f=load(dir,extras[2]);if(m.status!=='READY'||m.scope!=='SYNTHETIC_ONLY'||o.status!=='READY'||f.status!=='READY'||!o.tenantId||!o.outletId||o.tenantId!==f.tenantId||o.outletId!==f.outletId)throw Error('BETA_DATA_NOT_READY');}
function inside(parent,child){const r=relative(parent,child);return r===''||(!r.startsWith('..'+(process.platform==='win32'?'\\':'/'))&&r!=='..'&&!isAbsolute(r));}
function paths(source,dest){source=realpathSync(resolve(source));dest=resolve(dest);if(existsSync(dest))throw Error('DESTINATION_EXISTS');dest=join(realpathSync(dirname(dest)),relative(dirname(dest),dest));if(inside(source,dest))throw Error('DESTINATION_INSIDE_SOURCE');return [source,dest];}
async function locked(dir,fn){const lock=join(dir,'RUNNING.lock');let fd;try{fd=openSync(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Error('BETA_ALREADY_RUNNING_OR_STALE_LOCK');throw e;}closeSync(fd);try{return await fn();}finally{unlinkSync(lock);}}
function copyExtras(source,dest){for(const f of extras){copyFileSync(regular(join(source,f)),join(dest,f));chmodSync(join(dest,f),0o600);}}
function entries(dir){return Object.fromEntries([...extras,...core.map(f=>'unified/'+f)].map(f=>[f,hash(regular(join(dir,f)))]));}
export async function backupBeta(source,dest){[source,dest]=paths(source,dest);return locked(source,async()=>{ready(source);for(const f of core.slice(0,2))regular(join(source,f));mkdirSync(dest,{mode:0o700});try{await snapshot(source,join(dest,'unified'));copyExtras(source,dest);writeFileSync(join(dest,manifest),JSON.stringify({format:'TAVORA_BETA_BACKUP_1',sha256:entries(dest)},null,2)+'\n',{flag:'wx',mode:0o600});verifyBeta(dest);return {verified:true};}catch(e){rmSync(dest,{recursive:true,force:true});throw e;}});}
export function verifyBeta(dir){ready(dir);const m=load(dir,manifest),actual=entries(dir);if(m.format!=='TAVORA_BETA_BACKUP_1'||Object.keys(m.sha256??{}).length!==Object.keys(actual).length||!Object.entries(actual).every(([f,v])=>m.sha256?.[f]===v))throw Error('BETA_BACKUP_CHECKSUM_MISMATCH');verify(join(dir,'unified'));return {verified:true};}
export async function restoreBeta(source,dest){[source,dest]=paths(source,dest);return locked(source,async()=>{verifyBeta(source);restore(join(source,'unified'),dest);try{copyExtras(source,dest);verifyBeta(source);for(const f of extras)if(hash(join(source,f))!==hash(join(dest,f)))throw Error('BETA_BACKUP_CHECKSUM_MISMATCH');ready(dest);return {restored:true,sessionsRevoked:true};}catch(e){rmSync(dest,{recursive:true,force:true});throw e;}});}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [action,source,dest,...extra]=process.argv.slice(2);try{if(extra.length||!source||!['backup','verify','restore'].includes(action)||(action==='verify'?!!dest:!dest))throw Error('Usage: beta-data.mjs backup SOURCE NEW_DEST | verify BACKUP | restore BACKUP NEW_DEST');console.log(JSON.stringify(action==='backup'?await backupBeta(source,dest):action==='verify'?verifyBeta(source):await restoreBeta(source,dest)));}catch(e){console.error('Beta data operation blocked:',String(e.code??e.message).split('\n')[0]);process.exitCode=1;}}
