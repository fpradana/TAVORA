// Durable negative acknowledgement: a reviewed fence and the original command serialize in one DB.
import {AuthError,validUUID} from '../../packages/auth-core/index.js';
export const recoverySchema=`CREATE TABLE lab_recovery_requests(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,namespace TEXT NOT NULL,id TEXT NOT NULL,path TEXT NOT NULL,user_id TEXT NOT NULL,device_id TEXT NOT NULL,role TEXT NOT NULL,reason TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(tenant_id,outlet_id,namespace,id));
CREATE TABLE lab_recovery_fences(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,namespace TEXT NOT NULL,id TEXT NOT NULL,reviewer TEXT NOT NULL,reason TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(tenant_id,outlet_id,namespace,id),FOREIGN KEY(tenant_id,outlet_id,namespace,id) REFERENCES lab_recovery_requests(tenant_id,outlet_id,namespace,id));
${['requests','fences'].flatMap(t=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER lab_recovery_${t}_${op.toLowerCase()} BEFORE ${op} ON lab_recovery_${t} BEGIN SELECT RAISE(ABORT,'IMMUTABLE_RECOVERY'); END;`)).join('\n')}`;
const rule=(ok,code,status=400)=>{if(!ok)throw new AuthError(code,status)};
const paths={CASH:['delivery/admit','shared/accept','shared/add','shared/move','shared/split-settle','shared/merge-settle','shared/settle','shifts/open','shifts/close'],WAIT:['waiter/requests','kitchen/transition'],KIT:['kitchen/transition'],SUP:['shared/void','shared/partial-void']};
const tables={shared:['lab_shared_commands','user_id'],waiter:['lab_waiter_requests','user_id'],kitchen:['lab_kitchen_commands','user_id'],shifts:['lab_shift_commands','actor']};
const scope=s=>[s.tenantId,s.outletId];
const exact=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
const note=x=>typeof x==='string'&&x.trim().length>=3&&x.length<=200&&!/[\x00-\x1f\x7f]/.test(x);
const allowed=(s,path)=>s.deviceId&&Object.hasOwn(paths,s.role)&&paths[s.role].includes(path);
function namespace(path){rule(typeof path==='string'&&Object.values(paths).some(v=>v.includes(path)),'INVALID_RECOVERY_PATH');return path==='delivery/admit'?'shared':path.split('/')[0];}
async function committed(q,s,n,id){const [table,actor]=tables[n];return q.get(`SELECT ${actor} AS actor,device_id FROM ${table} WHERE tenant_id=? AND outlet_id=? AND id=?`,...scope(s),id);}
async function requestRow(q,s,n,id){return q.get('SELECT * FROM lab_recovery_requests WHERE tenant_id=? AND outlet_id=? AND namespace=? AND id=?',...scope(s),n,id);}
async function fenceRow(q,s,n,id){return q.get('SELECT * FROM lab_recovery_fences WHERE tenant_id=? AND outlet_id=? AND namespace=? AND id=?',...scope(s),n,id);}
export async function guardRecovery(q,s,n,id){rule(!await fenceRow(q,s,n,id),'COMMAND_FENCED',409);}
const owns=(s,r)=>r.user_id===s.userId&&r.device_id===s.deviceId&&r.role===s.role;
const view=(s,path,id,state)=>({path,id,state,tenantId:s.tenantId,outletId:s.outletId,userId:s.userId,deviceId:s.deviceId,role:s.role});
export class RecoveryService{
 constructor(auth){this.auth=auth;}
 actor(t,token,op,b){return this.auth.authorized(t,token,async(q,s)=>{
  rule(exact(b,op==='request'?['path','id','reason']:['path','id'])&&validUUID(b.id),'INVALID_RECOVERY');const n=namespace(b.path);rule(allowed(s,b.path),'FORBIDDEN',403);
  const old=await committed(q,s,n,b.id);if(old){rule(old.actor===s.userId&&old.device_id===s.deviceId,'FORBIDDEN',403);return view(s,b.path,b.id,'COMMITTED_REPLAY_REQUIRED');}
  const r=await requestRow(q,s,n,b.id);if(r)rule(owns(s,r)&&r.path===b.path,'FORBIDDEN',403);
  if(r&&await fenceRow(q,s,n,b.id))return view(s,b.path,b.id,'FENCED');
  if(op==='request'){rule(note(b.reason),'INVALID_RECOVERY_REASON');if(r)rule(r.reason===b.reason.trim(),'RECOVERY_REQUEST_CONFLICT',409);else{await q.run('INSERT INTO lab_recovery_requests VALUES(?,?,?,?,?,?,?,?,?,?)',...scope(s),n,b.id,b.path,s.userId,s.deviceId,s.role,b.reason.trim(),this.auth.now());await this.auth.audit(q,t,s.userId,'RECOVERY_REQUESTED',b.id,s.outletId);}return view(s,b.path,b.id,'REVIEW');}
  return view(s,b.path,b.id,r?'REVIEW':'UNKNOWN');
 });}
 review(t,token,b){return this.auth.authorized(t,token,async(q,s)=>{
  rule(!s.deviceId&&['OWN','MGR'].includes(s.role),'FORBIDDEN',403);rule(exact(b,['path','id','reason'])&&validUUID(b.id)&&note(b.reason),'INVALID_RECOVERY');const n=namespace(b.path),r=await requestRow(q,s,n,b.id);rule(r&&r.path===b.path,'NOT_FOUND',404);rule(r.user_id!==s.userId,'SELF_APPROVAL',403);
  rule(!await committed(q,s,n,b.id),'COMMAND_ALREADY_COMMITTED',409);const old=await fenceRow(q,s,n,b.id);if(old){rule(old.reviewer===s.userId&&old.reason===b.reason.trim(),'RECOVERY_ALREADY_FENCED',409);return {id:b.id,path:b.path,state:'FENCED'};}
  await q.run('INSERT INTO lab_recovery_fences VALUES(?,?,?,?,?,?,?)',...scope(s),n,b.id,s.userId,b.reason.trim(),this.auth.now());await this.auth.audit(q,t,s.userId,'RECOVERY_FENCED',b.id,s.outletId);return {id:b.id,path:b.path,state:'FENCED'};
 });}
 list(t,token){return this.auth.authorized(t,token,async(q,s)=>{rule(!s.deviceId&&['OWN','MGR'].includes(s.role),'FORBIDDEN',403);const rows=await q.all('SELECT r.* FROM lab_recovery_requests r LEFT JOIN lab_recovery_fences f USING(tenant_id,outlet_id,namespace,id) WHERE r.tenant_id=? AND r.outlet_id=? AND f.id IS NULL ORDER BY r.created DESC,r.id LIMIT 101',...scope(s));const requests=[];for(const r of rows.slice(0,100))requests.push({id:r.id,path:r.path,userId:r.user_id,deviceId:r.device_id,role:r.role,reason:r.reason,created:r.created,state:await committed(q,s,r.namespace,r.id)?'COMMITTED_REPLAY_REQUIRED':'REVIEW'});return {requests,truncated:rows.length>100};});}
}
export async function recoveryHttp(req,res,lab){const m=/^\/api\/v1\/recovery\/([a-f0-9-]{36})\/(status|request|approve|list)$/.exec(req.url??'');if(!m)return false;const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};try{const [,t,op]=m,raw=/^Bearer [a-f0-9]{64}$/.test(req.headers.authorization??'')?req.headers.authorization.slice(7):'';const svc=new RecoveryService(lab.auth);if(req.method==='GET'&&op==='list')send(200,await svc.list(t,raw));else if(req.method==='POST'&&op!=='list'){rule(/^application\/json(?:;|$)/i.test(req.headers['content-type']??''),'JSON_REQUIRED',415);let n=0;const chunks=[];for await(const chunk of req){n+=chunk.length;rule(n<=4096,'BODY_TOO_LARGE',413);chunks.push(chunk);}let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new AuthError('INVALID_JSON')}send(200,await (op==='approve'?svc.review(t,raw,b):svc.actor(t,raw,op,b)));}else send(405,{code:'METHOD_NOT_ALLOWED'});}catch(e){send(e instanceof AuthError?e.status:503,{code:e instanceof AuthError?e.code:'LAB_UNAVAILABLE'});}return true;}
