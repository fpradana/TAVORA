// EA37: durable, outlet-scoped LAN sessions. The database contains token hashes,
// never bearer tokens. All writes use the existing serialized transaction queue.
import {createHash,randomBytes} from 'node:crypto';
const digest=token=>createHash('sha256').update(token).digest('hex');
const fail=(code,status)=>{throw Object.assign(Error(code),{code,status});};
const ttl=8*3600000;
export function createLanStore(db){
 const tx=(s,fn)=>db.tx(s.tenantId,fn);
 return {
 async init(s){await tx(s,async q=>{
  await q.run(`CREATE TABLE IF NOT EXISTS lab_lan_sessions(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,token_hash TEXT NOT NULL,issued_ms INTEGER NOT NULL,expires_ms INTEGER NOT NULL,PRIMARY KEY(tenant_id,outlet_id,token_hash),FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id))`);
  await q.run(`CREATE TABLE IF NOT EXISTS lab_lan_order_owners(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,request_id TEXT NOT NULL,token_hash TEXT NOT NULL,PRIMARY KEY(tenant_id,outlet_id,request_id),FOREIGN KEY(tenant_id,outlet_id,token_hash) REFERENCES lab_lan_sessions(tenant_id,outlet_id,token_hash) ON DELETE CASCADE)`);
  await q.run('CREATE INDEX IF NOT EXISTS lab_lan_owner_session ON lab_lan_order_owners(tenant_id,outlet_id,token_hash)');
 });},
 async find(s,token,now){if(!token)return null;const hash=digest(token);return tx(s,async q=>{const row=await q.get('SELECT issued_ms,expires_ms FROM lab_lan_sessions WHERE tenant_id=? AND outlet_id=? AND token_hash=?',s.tenantId,s.outletId,hash);return row&&now>=row.issued_ms&&now<row.expires_ms?hash:null;});},
 async create(s,now){const token=randomBytes(32).toString('hex');await tx(s,async q=>{
  await q.run('DELETE FROM lab_lan_sessions WHERE tenant_id=? AND outlet_id=? AND expires_ms<=?',s.tenantId,s.outletId,now);
  const n=await q.get('SELECT count(*) AS n FROM lab_lan_sessions WHERE tenant_id=? AND outlet_id=?',s.tenantId,s.outletId);if(n.n>=128)fail('LAN_SESSION_LIMIT',503);
  await q.run('INSERT INTO lab_lan_sessions VALUES(?,?,?,?,?)',s.tenantId,s.outletId,digest(token),now,now+ttl);
 });return token;},
 async reserve(s,hash,id,now){if(!hash)fail('LAN_ORDER_NOT_AVAILABLE',409);return tx(s,async q=>{
  const session=await q.get('SELECT 1 FROM lab_lan_sessions WHERE tenant_id=? AND outlet_id=? AND token_hash=? AND issued_ms<=? AND expires_ms>?',s.tenantId,s.outletId,hash,now,now);if(!session)fail('LAN_JOIN_REQUIRED',401);
  const prev=await q.get('SELECT token_hash FROM lab_lan_order_owners WHERE tenant_id=? AND outlet_id=? AND request_id=?',s.tenantId,s.outletId,id);if(prev){if(prev.token_hash!==hash)fail('LAN_ORDER_NOT_AVAILABLE',409);return;}
  if(await q.get('SELECT 1 FROM lab_waiter_requests WHERE tenant_id=? AND outlet_id=? AND id=?',s.tenantId,s.outletId,id))fail('LAN_ORDER_NOT_AVAILABLE',409);
  const n=await q.get('SELECT count(*) AS n FROM lab_lan_order_owners WHERE tenant_id=? AND outlet_id=? AND token_hash=?',s.tenantId,s.outletId,hash);if(n.n>=100)fail('LAN_ORDER_LIMIT',429);
  await q.run('INSERT INTO lab_lan_order_owners VALUES(?,?,?,?)',s.tenantId,s.outletId,id,hash);
 });},
 async owns(s,hash,id,clock=Date.now){return tx(s,async q=>{const now=clock();return !!await q.get('SELECT 1 FROM lab_lan_order_owners a JOIN lab_lan_sessions b ON b.tenant_id=a.tenant_id AND b.outlet_id=a.outlet_id AND b.token_hash=a.token_hash WHERE a.tenant_id=? AND a.outlet_id=? AND a.request_id=? AND a.token_hash=? AND b.issued_ms<=? AND b.expires_ms>?',s.tenantId,s.outletId,id,hash,now,now);});},
 async recovery(s,hash,clock=Date.now){return tx(s,async q=>{const now=clock();const valid=await q.get('SELECT 1 FROM lab_lan_sessions WHERE tenant_id=? AND outlet_id=? AND token_hash=? AND issued_ms<=? AND expires_ms>?',s.tenantId,s.outletId,hash,now,now);if(!valid)fail('LAN_JOIN_REQUIRED',401);const rows=await q.all('SELECT r.id,r.result,r.created FROM lab_lan_order_owners a JOIN lab_waiter_requests r ON r.tenant_id=a.tenant_id AND r.outlet_id=a.outlet_id AND r.id=a.request_id WHERE a.tenant_id=? AND a.outlet_id=? AND a.token_hash=? ORDER BY r.created DESC,r.id DESC LIMIT 100',s.tenantId,s.outletId,hash);return rows.map(r=>{const x=JSON.parse(r.result);return {id:r.id,tableName:x.tableName,total:x.total,created:r.created};});});}
 };
}
