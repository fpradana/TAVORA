// Read local metadata without printing secrets. Database scope check is performed only
// while startup holds its cooperative lock, before any writable database open.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {digest,constantEqual} from '../packages/auth-core/index.js';
const load=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'));
export function readExistingCredentials(dir,clean){
 try{
  const ops=load(dir,'OPS_DEMO_LOCAL.json'),offline=load(dir,'OFFLINE_MOBILE_LOCAL.json'),operator=load(dir,'OPERATOR_LOCAL.json');
  if(!ops||!offline||ops.status!=='READY'||offline.status!==(clean?'NOT_CONFIGURED':'READY')||typeof ops.tenantId!=='string'||!ops.tenantId||typeof ops.outletId!=='string'||!ops.outletId||ops.tenantId!==offline.tenantId||ops.outletId!==offline.outletId||typeof operator?.operatorToken!=='string'||!/^[a-f0-9]{64}$/.test(operator.operatorToken))throw Error();
  return {tenantId:ops.tenantId,outletId:ops.outletId,operatorToken:operator.operatorToken};
 }catch{throw Error('BETA_CREDENTIAL_SCOPE_MISMATCH');}
}
export function verifyExistingDatabaseScope(dir,{tenantId,outletId,operatorToken}){
 let db;
 try{
  db=new DatabaseSync(join(dir,'control.sqlite'),{readOnly:true});
  if(![10,11].includes(db.prepare('SELECT version FROM unified_profile WHERE singleton=1').get()?.version)||!db.prepare('SELECT 1 FROM outlets WHERE tenant_id=? AND id=? AND active=1').get(tenantId,outletId)||!constantEqual(db.prepare('SELECT token_hash FROM saas_operator WHERE singleton=1').get()?.token_hash,digest(operatorToken)))throw Error();
 }catch{throw Error('BETA_CREDENTIAL_SCOPE_MISMATCH');}finally{db?.close();}
}
