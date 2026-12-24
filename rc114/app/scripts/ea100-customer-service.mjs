// Local-only provisioning for synthetic clean profiles. Intent is persisted before
// DB mutation; user and device are created in one authorized SQLite transaction.
import {randomUUID,randomBytes} from 'node:crypto';
import {digest,secretHash,secretVerify,constantEqual} from '../packages/auth-core/index.js';
const fail=code=>{throw Error(code)};
export async function provisionCleanCustomer(lab,ops,save){
 const {tenantId:t,outletId:o}=ops;
 if(ops.customerService?.state==='READY')return ops;
 if(!ops.customerService){
  const id=randomUUID();ops={...ops,customerService:{state:'PENDING',userId:id,username:'customer-'+id.slice(0,12),password:'Tavora!'+randomBytes(24).toString('hex'),deviceId:randomUUID(),deviceSecret:randomBytes(32).toString('hex')}};
  save(ops);
 }
 const a=ops.customerService;
 if(a.state!=='PENDING')fail('CUSTOMER_SERVICE_STATE_INVALID');
 const {token}=await lab.auth.login(t,{outletId:o,...ops.actors.owner});
 try{
  await lab.auth.authorized(t,token,async(q,s)=>{
   if(s.role!=='OWN'||s.deviceId||s.outletId!==o)fail('CUSTOMER_SERVICE_OWNER_REQUIRED');
   const u=await q.get('SELECT u.id,u.username,u.password_hash,u.active,u.is_owner,m.role FROM auth_users u LEFT JOIN auth_memberships m ON m.tenant_id=u.tenant_id AND m.user_id=u.id AND m.outlet_id=? WHERE u.tenant_id=? AND u.id=?',o,t,a.userId);
   const d=await q.get('SELECT d.kind,d.status,k.secret_hash FROM devices d LEFT JOIN auth_device_keys k ON k.tenant_id=d.tenant_id AND k.outlet_id=d.outlet_id AND k.device_id=d.id WHERE d.tenant_id=? AND d.outlet_id=? AND d.id=?',t,o,a.deviceId);
   if(u||d){if(!u||!d||u.username!==a.username||!u.active||u.is_owner||u.role!=='WAIT'||d.kind!=='WAITER'||d.status!=='ACTIVE'||!await secretVerify(a.password,u.password_hash)||!constantEqual(digest(a.deviceSecret),d.secret_hash))fail('CUSTOMER_SERVICE_RECOVERY_CONFLICT');return;}
   await lab.service.allocate(q,t,'users');await lab.service.allocate(q,t,'devices');
   await q.run('INSERT INTO auth_users(tenant_id,id,username,name,password_hash,is_owner,active) VALUES(?,?,?,?,?,0,1)',t,a.userId,a.username,'Customer order service',await secretHash(a.password));
   await q.run('INSERT INTO auth_memberships VALUES(?,?,?,?)',t,o,a.userId,'WAIT');
   await q.run("INSERT INTO devices(tenant_id,outlet_id,id,name,kind,status,public_key,receipt_prefix) VALUES(?,?,?,?,?,'ACTIVE','LAB_UNBOUND',?)",t,o,a.deviceId,'Customer order service','WAITER',a.deviceId.replaceAll('-','').slice(0,16));
   await q.run('INSERT INTO auth_device_keys VALUES(?,?,?,?)',t,o,a.deviceId,digest(a.deviceSecret));
   await lab.auth.audit(q,t,s.userId,'CUSTOMER_SERVICE_PROVISIONED',a.userId,o);
  });
  // Do not store active tokens. READY is published only after the pair commits.
  ops={...ops,customerService:{...a,state:'READY'}};save(ops);return ops;
 }finally{await lab.auth.logout(t,token).catch(()=>{});}
}
export function cleanCustomerScope(ops){
 const a=ops.customerService;
 return {...ops,cleanCustomer:true,actors:{...ops.actors,WAIT:a?.state==='READY'?a:undefined}};
}
