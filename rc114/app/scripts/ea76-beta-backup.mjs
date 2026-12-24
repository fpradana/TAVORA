// Cold synthetic beta backup. No production data, no automatic lock removal, no overwrite.
import {DatabaseSync} from 'node:sqlite';
import {financialReport,financeEnabled,completionEnabled,verifyJournalEntries} from '../apps/integration-lab/finance.mjs';
import {verifyInventory,inventoryDiagnosticCodes} from '../apps/integration-lab/inventory-diagnostics.mjs';
import {snapshot,verify,restore} from '../apps/unified-lab/backup.mjs';
import {inspectData} from './beta-preflight.mjs';
import {inspectPathChain,inspectOwnedFiles} from './beta-file-safety.mjs';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,realpathSync,readdirSync,readFileSync,writeFileSync,copyFileSync,mkdirSync,rmSync,openSync,closeSync,unlinkSync,chmodSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const required=['BETA_LOCAL_STATE.json','OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json'];
const optional=['RICH_DEMO_HISTORY.json','COMMERCIAL_DEMO_HISTORY.json','LIVE_DEMO_STATE.json'];
const manifest='BETA_SNAPSHOT.json',format='TAVORA_BETA_COLD_SNAPSHOT_1';
const file=(p)=>{const st=lstatSync(p);if(!st.isFile()||st.nlink!==1)throw Error('UNSAFE_FILE');return p;};
const sha=p=>createHash('sha256').update(readFileSync(file(p))).digest('hex');
const read=p=>JSON.parse(readFileSync(file(p),'utf8'));
const inside=(a,b)=>{const r=relative(a,b);return r===''||(r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r));};
function folder(p){p=inspectPathChain(p);if(!lstatSync(p).isDirectory())throw Error('UNSAFE_DIRECTORY');return realpathSync(p);}
function target(src,p){p=inspectPathChain(p);if(existsSync(p))throw Error('DESTINATION_EXISTS');const parent=folder(dirname(p));p=join(parent,relative(dirname(p),p));if(inside(src,p)||inside(p,src))throw Error('NESTED_DESTINATION');return p;}
function lock(dir){const p=join(dir,'RUNNING.lock');let fd;try{fd=openSync(p,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Error('SERVER_RUNNING_OR_STALE_LOCK');throw e;}closeSync(fd);return ()=>unlinkSync(p);}
function privateCopy(a,b){copyFileSync(file(a),b);chmodSync(b,0o600);}
function metadata(dir){const state=read(join(dir,required[0])),ops=read(join(dir,required[1])),offline=read(join(dir,required[2]));if(state.status!=='READY'||state.scope!=='SYNTHETIC_ONLY'||ops.status!=='READY'||offline.status!==(state.profile==='CLEAN'?'NOT_CONFIGURED':'READY')||!ops.tenantId||!ops.outletId||ops.tenantId!==offline.tenantId||ops.outletId!==offline.outletId)throw Error('BETA_METADATA_INVALID');return ops;}
function scopeMatches(dir,ops){const db=new DatabaseSync(join(dir,'control.sqlite'),{readOnly:true});try{if(!db.prepare('SELECT 1 FROM outlets WHERE tenant_id=? AND id=? AND active=1').get(ops.tenantId,ops.outletId))throw Error('BETA_SCOPE_MISMATCH');}finally{db.close();}}
export async function createBetaSnapshot(source,destination){const src=folder(source),dest=target(src,destination);const unlock=lock(src);let created=false;try{inspectOwnedFiles(src);const allowed=new Set([...required,...optional,'control.sqlite','control.sqlite-wal','control.sqlite-shm','control.sqlite-journal','OPERATOR_LOCAL.json','RUNNING.lock']);if(readdirSync(src).some(n=>!allowed.has(n)))throw Error('UNRECOGNIZED_DATA_FILES');for(const n of readdirSync(src))file(join(src,n));const ops=metadata(src);scopeMatches(src,ops);mkdirSync(dest,{mode:0o700});created=true;await snapshot(src,join(dest,'unified'));const names=[...required,...optional.filter(n=>existsSync(join(src,n)))];for(const n of names)privateCopy(join(src,n),join(dest,n));const checks=Object.fromEntries([...names,'unified/manifest.json'].map(n=>[n,sha(join(dest,n))]));writeFileSync(join(dest,manifest),JSON.stringify({format,checks},null,2)+'\n',{flag:'wx',mode:0o600});return verifyBetaSnapshot(dest);}catch(e){if(created)rmSync(dest,{recursive:true,force:true});throw e;}finally{unlock();}}
export function verifyBetaSnapshot(source){const src=folder(source),m=read(join(src,manifest));if(m.format!==format||!m.checks||typeof m.checks!=='object'||Array.isArray(m.checks))throw Error('INVALID_BETA_MANIFEST');const names=Object.keys(m.checks),allowed=[...required,...optional,'unified/manifest.json'];if(!required.every(n=>names.includes(n))||!names.includes('unified/manifest.json')||names.some(n=>!allowed.includes(n)))throw Error('INVALID_BETA_MANIFEST');const actual=readdirSync(src).sort(),expected=[manifest,'unified',...names.filter(n=>!n.startsWith('unified/'))].sort();if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('UNEXPECTED_SNAPSHOT_FILES');const u=folder(join(src,'unified'));const unifiedNames=readdirSync(u),unifiedRequired=['OPERATOR_LOCAL.json','control.sqlite','manifest.json'],unifiedAllowed=[...unifiedRequired,'control.sqlite-wal','control.sqlite-shm','control.sqlite-journal'];if(!unifiedRequired.every(n=>unifiedNames.includes(n))||unifiedNames.some(n=>!unifiedAllowed.includes(n)))throw Error('UNEXPECTED_UNIFIED_FILES');for(const n of unifiedNames)file(join(u,n));for(const n of ['control.sqlite','OPERATOR_LOCAL.json','manifest.json'])file(join(u,n));for(const n of names)if(sha(join(src,n))!==m.checks[n])throw Error('BETA_CHECKSUM_MISMATCH');verify(u);scopeMatches(u,metadata(src));return {status:'VERIFIED',format,files:names.length+3};}
export function restoreBetaSnapshot(source,destination){const src=folder(source),dest=target(src,destination);verifyBetaSnapshot(src);mkdirSync(dest,{mode:0o700});let unlock;try{unlock=lock(dest);const stage=join(dest,'.restore-stage');const result=restore(join(src,'unified'),stage);for(const n of ['control.sqlite','OPERATOR_LOCAL.json'])privateCopy(join(stage,n),join(dest,n));rmSync(stage,{recursive:true,force:true});const m=read(join(src,manifest));for(const n of [...required,...optional].filter(n=>Object.hasOwn(m.checks,n))){privateCopy(join(src,n),join(dest,n));if(sha(join(dest,n))!==m.checks[n])throw Error('BETA_CHECKSUM_MISMATCH');}scopeMatches(dest,metadata(dest));verifyBetaSnapshot(src);unlock();unlock=null;return {status:'RESTORED_NEW_DIRECTORY',sessionsRevoked:result.sessionsRevoked,offlineDeviceState:'REVALIDATION_REQUIRED'};}catch(e){if(unlock)unlock();rmSync(dest,{recursive:true,force:true});throw e;}}
// Cold integrity inspection uses the same lock protocol as backup; never repairs or reports raw database contents.
export function inspectColdIntegrity(source){
 let unlock;try{const src=folder(source);const state=inspectData(src);if(state.status!=='READY_EXISTING')return {status:'BLOCKED',code:'PROFILE_NOT_READY',integrityVerified:false};unlock=lock(src);inspectOwnedFiles(src);const ops=metadata(src);scopeMatches(src,ops);const db=new DatabaseSync(join(src,'control.sqlite'),{readOnly:true});try{if(db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('DATABASE_INTEGRITY_FAILURE');}finally{db.close();}return {status:'VERIFIED',code:'SQLITE_AND_SCOPE_OK',integrityVerified:true};}catch(e){const known=['DATABASE_INTEGRITY_FAILURE','BETA_SCOPE_MISMATCH','BETA_METADATA_INVALID','SERVER_RUNNING_OR_STALE_LOCK'];return {status:'BLOCKED',code:known.includes(e.message)?e.message:'LOCAL_FILE_OR_DATABASE_ERROR',integrityVerified:false};}finally{if(unlock)unlock();}
}
// Cold financial diagnostics use the cooperative lock and a strictly read-only SQL adapter.
// Report codes only; no account amounts, identifiers, raw errors or journal contents leave this function.
const financeDiagnosticCodes=new Set(['DATABASE_INTEGRITY_FAILURE','BETA_SCOPE_MISMATCH','BETA_METADATA_INVALID','SERVER_RUNNING_OR_STALE_LOCK','JOURNAL_METADATA_INVALID','JOURNAL_ENTRY_INVALID','JOURNAL_ENTRY_UNBALANCED','AP_RECONCILIATION_FAILED','BANK_RECONCILIATION_FAILED','CASH_RECONCILIATION_FAILED','DRAWER_RECONCILIATION_FAILED','OFFLINE_DRAWER_RECONCILIATION_FAILED','TENDER_RECONCILIATION_FAILED','SIM_CLEARING_RECONCILIATION_FAILED','REFUND_RECONCILIATION_FAILED','DRAWER_REFUND_RECONCILIATION_FAILED','DRAWER_EXPENSE_RECONCILIATION_FAILED','DRAWER_EXPENSE_INCONSISTENT','DRAWER_TRANSFER_INCONSISTENT','UNBALANCED_JOURNAL','BALANCE_SHEET_MISMATCH','FINANCE_LIMIT']);
export async function inspectColdFinance(source){
 let unlock,db;const result=(status,code,extra={})=>({status,code,scope:'COLD_SELECTED_OUTLET_FINANCE',financeVerified:status==='VERIFIED',...extra});
 try{
  const src=folder(source);if(inspectData(src).status!=='READY_EXISTING')return result('BLOCKED','PROFILE_NOT_READY');
  unlock=lock(src);inspectOwnedFiles(src);const ops=metadata(src);scopeMatches(src,ops);
  db=new DatabaseSync(join(src,'control.sqlite'),{readOnly:true});db.exec('PRAGMA query_only=ON; BEGIN');
  if(db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('DATABASE_INTEGRITY_FAILURE');
  const q={get:(sql,...args)=>db.prepare(sql).get(...args),all:(sql,...args)=>db.prepare(sql).all(...args)};
  const scope={tenantId:ops.tenantId,outletId:ops.outletId};
  if(!await financeEnabled(q,scope)||!await completionEnabled(q,scope))return result('BLOCKED','FINANCE_COMPLETION_REQUIRED');
  const journalEntries=await verifyJournalEntries(q,scope);await financialReport(q,scope);
  return result('VERIFIED','JOURNAL_AND_SUBLEDGER_CHECKS_OK',{journalEntries});
 }catch(e){const known=financeDiagnosticCodes;const code=e.code??e.message;return result('BLOCKED',known.has(code)?code:'LOCAL_FILE_OR_DATABASE_ERROR');}
 finally{try{db?.close();}finally{if(unlock)unlock();}}
}
// One cooperative lock, one read-only snapshot. Independent status per check; no automatic remediation.
export async function inspectColdHealth(source){
 let unlock,db;const checks={sqlite:{status:'NOT_RUN'},finance:{status:'NOT_RUN'},inventory:{status:'NOT_RUN'}};
 const result=(status,code)=>({status,code,scope:'COLD_SELECTED_OUTLET_HEALTH',checks});
 const safe=(e,codes)=>codes.has(e.code??e.message)?(e.code??e.message):'LOCAL_FILE_OR_DATABASE_ERROR';
 try{
  const src=folder(source);if(inspectData(src).status!=='READY_EXISTING')return result('BLOCKED','PROFILE_NOT_READY');
  unlock=lock(src);inspectOwnedFiles(src);const ops=metadata(src);scopeMatches(src,ops);
  db=new DatabaseSync(join(src,'control.sqlite'),{readOnly:true});db.exec('PRAGMA query_only=ON; BEGIN');
  if(db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length){checks.sqlite={status:'BLOCKED',code:'DATABASE_INTEGRITY_FAILURE'};return result('BLOCKED','DATABASE_INTEGRITY_FAILURE');}
  checks.sqlite={status:'VERIFIED',code:'SQLITE_AND_SCOPE_OK'};
  const q={get:(sql,...args)=>db.prepare(sql).get(...args),all:(sql,...args)=>db.prepare(sql).all(...args)},scope={tenantId:ops.tenantId,outletId:ops.outletId};
  const financeReady=await financeEnabled(q,scope)&&await completionEnabled(q,scope);
  if(!financeReady){checks.finance={status:'BLOCKED',code:'FINANCE_COMPLETION_REQUIRED'};checks.inventory={status:'NOT_RUN',code:'FINANCE_COMPLETION_REQUIRED'};return result('BLOCKED','CHECKS_REQUIRE_REVIEW');}
  try{const journalEntries=await verifyJournalEntries(q,scope);await financialReport(q,scope);checks.finance={status:'VERIFIED',code:'JOURNAL_AND_SUBLEDGER_CHECKS_OK',journalEntries};}catch(e){checks.finance={status:'BLOCKED',code:safe(e,financeDiagnosticCodes)};}
  try{const counts=await verifyInventory(q,scope);checks.inventory={status:'VERIFIED',code:'STOCK_AND_RESERVATIONS_OK',...counts};}catch(e){checks.inventory={status:'BLOCKED',code:safe(e,inventoryDiagnosticCodes)};}
  return Object.values(checks).every(x=>x.status==='VERIFIED')?result('VERIFIED','SELECTED_CHECKS_OK'):result('BLOCKED','CHECKS_REQUIRE_REVIEW');
 }catch(e){return result('BLOCKED',safe(e,financeDiagnosticCodes));}
 finally{try{db?.close();}finally{if(unlock)unlock();}}
}
export function diagnoseBeta(source){const state=inspectData(resolve(source));return {status:state.status,detail:state.detail,node:process.version,platform:process.platform,production:'NO_GO',containsSecrets:false};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{const [op,src,dst,...rest]=process.argv.slice(2);if(!src||rest.length||!['snapshot','verify','restore','diagnose','integrity','finance-check','health-check'].includes(op)||(['snapshot','restore'].includes(op)!==!!dst))throw Error('USAGE: snapshot SOURCE NEW_DEST | verify SNAPSHOT | restore SNAPSHOT NEW_DEST | diagnose DATA | integrity DATA | finance-check DATA | health-check DATA');const result=op==='snapshot'?await createBetaSnapshot(src,dst):op==='verify'?verifyBetaSnapshot(src):op==='restore'?restoreBetaSnapshot(src,dst):op==='integrity'?inspectColdIntegrity(src):op==='finance-check'?await inspectColdFinance(src):op==='health-check'?await inspectColdHealth(src):diagnoseBeta(src);console.log(JSON.stringify(result,null,2));if(result.status==='BLOCKED')process.exitCode=1;}catch(e){console.error('TAVORA BACKUP BLOCKED: '+(/^[A-Z_]+$/.test(e.message)?e.message:'LOCAL_FILE_OR_DATABASE_ERROR'));process.exitCode=1;}}
