import {createPublicKey,verify} from 'node:crypto';
import {AuthError,validUUID} from '../../packages/auth-core/index.js';
import {stable} from '../../packages/poc-core/core.js';
import {offlineShiftMessage} from '../../packages/sync-core/lane.js';
import {postOfflineShiftHandover} from '../integration-lab/finance.mjs';
export const offlineShiftSchema=`
CREATE TABLE lab_offline_shift_modes(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,PRIMARY KEY(tenant_id,outlet_id,device_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_grants(tenant_id,outlet_id,device_id));
CREATE TABLE lab_offline_shift_closes(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),signature TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(tenant_id,outlet_id,device_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_shift_modes(tenant_id,outlet_id,device_id));
CREATE TABLE lab_offline_shift_handovers(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,command_id TEXT NOT NULL,actor TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>=0),expected INTEGER NOT NULL CHECK(expected>=0),reason TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(tenant_id,outlet_id,device_id),UNIQUE(tenant_id,outlet_id,command_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_shift_closes(tenant_id,outlet_id,device_id));
${['modes','closes','handovers'].flatMap(t=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER offline_shift_${t}_${op.toLowerCase()} BEFORE ${op} ON lab_offline_shift_${t} BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_SHIFT'); END;`)).join('\n')}
`;
const rule=(ok,code,status=400)=>{if(!ok)throw new AuthError(code,status)};
const scope=s=>[s.tenantId,s.outletId];
const exact=(b,ks)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===ks.length&&ks.every(k=>Object.hasOwn(b,k));
const note=x=>typeof x==='string'&&x===x.trim()&&x.length>=3&&x.length<=200&&!/[\x00-\x1f\x7f]/.test(x);
const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e12;
export const shiftMode=async(q,s,d=s.deviceId)=>Boolean(await q.get('SELECT 1 FROM lab_offline_shift_modes WHERE tenant_id=? AND outlet_id=? AND device_id=?',...scope(s),d));
export const shiftResolved=async(q,s,d)=>Boolean(await q.get('SELECT 1 FROM lab_offline_shift_handovers WHERE tenant_id=? AND outlet_id=? AND device_id=?',...scope(s),d));
export async function submitShift(q,s,b,now){
 rule(await shiftMode(q,s),'OFFLINE_SHIFT_MODE_REQUIRED',409);
 rule(exact(b,['streamId','lastSeq','total','digest','opening','counted','reason','signature'])&&amount(b.opening)&&amount(b.counted)&&amount(b.total)&&b.opening+b.total<=1e12&&b.counted>=b.opening&&note(b.reason)&&typeof b.signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(b.signature),'INVALID_OFFLINE_SHIFT_CLOSE');
 const a=[...scope(s),s.deviceId], {signature,...m}=b;
 const seal=await q.get('SELECT manifest FROM lab_offline_seals WHERE tenant_id=? AND outlet_id=? AND device_id=?',...a);rule(seal,'OFFLINE_SEAL_REQUIRED',409);
 const {opening,counted,reason,...manifest}=m;rule(stable(manifest)===seal.manifest,'OFFLINE_SHIFT_MANIFEST_MISMATCH',409);
 const stream=await q.get('SELECT public_key FROM sync_streams WHERE tenant_id=? AND outlet_id=? AND device_id=? AND user_id=? AND stream_id=?',...a,s.userId,m.streamId);rule(stream&&verify(null,Buffer.from(offlineShiftMessage(m)),createPublicKey(stream.public_key),Buffer.from(signature,'base64')),'INVALID_SIGNATURE',403);
 const old=await q.get('SELECT body,signature FROM lab_offline_shift_closes WHERE tenant_id=? AND outlet_id=? AND device_id=?',...a);
 if(old)rule(old.body===stable(m)&&old.signature===signature,'OFFLINE_SHIFT_CLOSE_CONFLICT',409);else await q.run('INSERT INTO lab_offline_shift_closes VALUES(?,?,?,?,?,?)',...a,stable(m),signature,now);
 return {deviceId:s.deviceId,status:await shiftResolved(q,s,s.deviceId)?'HANDED_OVER':'CLOSED',expected:m.total,actual:counted-opening,variance:counted-opening-m.total};
}
export async function approveShift(q,s,b,now){
 rule(!s.deviceId&&['OWN','MGR'].includes(s.role),'FORBIDDEN',403);
 rule(exact(b,['deviceId','commandId','received','reason'])&&validUUID(b.deviceId)&&validUUID(b.commandId)&&amount(b.received)&&note(b.reason),'INVALID_OFFLINE_SHIFT_HANDOVER');
 const a=[...scope(s),b.deviceId];const row=await q.get('SELECT c.body,g.user_id FROM lab_offline_shift_closes c JOIN lab_offline_grants g USING(tenant_id,outlet_id,device_id) WHERE c.tenant_id=? AND c.outlet_id=? AND c.device_id=?',...a);rule(row,'OFFLINE_SHIFT_CLOSE_REQUIRED',409);rule(row.user_id!==s.userId,'SELF_APPROVAL',403);
 const m=JSON.parse(row.body),actual=m.counted-m.opening;rule(b.received===actual,'DRAWER_COUNT_MISMATCH',409);
 const old=await q.get('SELECT * FROM lab_offline_shift_handovers WHERE tenant_id=? AND outlet_id=? AND command_id=?',...scope(s),b.commandId);
 const result={deviceId:b.deviceId,status:'HANDED_OVER',expected:m.total,actual,variance:actual-m.total};
 if(old){rule(old.device_id===b.deviceId&&old.actor===s.userId&&old.amount===actual&&old.reason===b.reason,'KEY_HASH_MISMATCH',409);return result;}
 rule(!await shiftResolved(q,s,b.deviceId),'ALREADY_REMITTED',409);
 rule(!await q.get('SELECT 1 FROM sync_sales a JOIN lab_offline_remits b USING(tenant_id,event_id) WHERE a.tenant_id=? AND a.outlet_id=? AND a.device_id=?',...a),'OFFLINE_MIXED_REMIT',409);
 await postOfflineShiftHandover(q,s,b.deviceId,m.total,actual,now);
 await q.run('INSERT INTO lab_offline_shift_handovers VALUES(?,?,?,?,?,?,?,?,?)',...a,b.commandId,s.userId,actual,m.total,b.reason,now);return result;
}
export async function listShifts(q,s){rule(!s.deviceId&&['OWN','MGR','FIN'].includes(s.role),'FORBIDDEN',403);const rows=await q.all('SELECT g.device_id,g.user_id,c.body,h.amount,h.actor,h.reason AS handover_reason FROM lab_offline_shift_modes m JOIN lab_offline_grants g USING(tenant_id,outlet_id,device_id) LEFT JOIN lab_offline_shift_closes c USING(tenant_id,outlet_id,device_id) LEFT JOIN lab_offline_shift_handovers h USING(tenant_id,outlet_id,device_id) WHERE m.tenant_id=? AND m.outlet_id=? ORDER BY g.created DESC LIMIT 201',...scope(s));return {shifts:rows.slice(0,200).map(r=>({deviceId:r.device_id,userId:r.user_id,status:r.actor?'HANDED_OVER':r.body?'CLOSED':'AWAITING_CLOSE',close:r.body?JSON.parse(r.body):null,received:r.amount,reviewer:r.actor,reviewReason:r.handover_reason})),truncated:rows.length>200};}
