import {reservedTransfer} from './transfer-approval.mjs';
// Verified internal cash transfer; no physical movement is performed by this API.
import {AuthError} from '../../packages/auth-core/index.js';
const rule=(ok,code,status=409)=>{if(!ok)throw new AuthError(code,status)};
const scope=s=>[s.tenantId,s.outletId];
const money=x=>Number.isSafeInteger(x)&&x>0&&x<=1e12;
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export async function drawerTransfers(q,s,shiftId=null){
 if(!await q.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lab_finance_commands'"))return [];
 const rows=await q.all(`SELECT id,actor,body,result FROM lab_finance_commands WHERE tenant_id=? AND outlet_id=? AND json_extract(body,'$.op') IN ('drawer-transfer','approve-transfer')${shiftId===null?'':" AND json_extract(result,'$.shiftId')=?"} ORDER BY rowid DESC`,...scope(s),...(shiftId===null?[]:[shiftId]));
 return rows.map(r=>{const {op,input}=JSON.parse(r.body),v=JSON.parse(r.result);const b=op==='approve-transfer'?{...v,reason:v.reviewReason}:input;rule(id(b.shiftId)&&money(b.amount)&&['IN','OUT'].includes(b.direction)&&v.id===r.id&&v.shiftId===b.shiftId&&v.amount===b.amount&&v.direction===b.direction,'DRAWER_TRANSFER_INCONSISTENT');return {...v,actor:r.actor,reason:b.reason.trim()};});
}
export async function drawerTransferTotals(q,s,shiftId=null){const rows=await drawerTransfers(q,s,shiftId);let incoming=0n,outgoing=0n;for(const r of rows){if(r.direction==='IN')incoming+=BigInt(r.amount);else outgoing+=BigInt(r.amount);}return {incoming,outgoing,net:incoming-outgoing};}
export async function transferCommand(q,s,b,{post,cashAvailable,now,shiftView,excludeReservation=null}){
 rule(exact(b,['commandId','shiftId','version','direction','amount','reason'])&&id(b.shiftId)&&Number.isSafeInteger(b.version)&&b.version>0&&['IN','OUT'].includes(b.direction)&&money(b.amount)&&typeof b.reason==='string'&&b.reason.trim().length>=3&&b.reason.trim().length<=200,'INVALID_DRAWER_TRANSFER',400);
 rule(await q.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lab_handover_enabled'")&&await q.get('SELECT 1 FROM lab_handover_enabled WHERE tenant_id=? AND outlet_id=?',...scope(s)),'SHIFT_HANDOVER_REQUIRED');
 const r=await q.get('SELECT * FROM lab_shifts WHERE tenant_id=? AND outlet_id=? AND id=?',...scope(s),b.shiftId);rule(r,'SHIFT_NOT_FOUND',404);rule(r.status==='OPEN'&&r.version===b.version,'SHIFT_CONFLICT');rule(r.actor!==s.userId,'SELF_APPROVAL',403);
 const v=await shiftView(q,r),delta=b.direction==='IN'?b.amount:-b.amount,expected=v.expected+delta;
 rule(expected>=r.opening&&expected<=1e12&&(delta>0?(v.cashIn??0)+b.amount:(v.cashOut??0)+b.amount)<=1e12,'DRAWER_TRANSFER_LIMIT');
 if(delta>0)await cashAvailable(q,s,b.amount);else rule(BigInt(expected-r.opening)>=await reservedTransfer(q,s,'OUT',r.id,excludeReservation),'DRAWER_TRANSFER_LIMIT');
 const [debit,credit]=delta>0?['DRAWER','CASH']:['CASH','DRAWER'];
 await post(q,s,delta>0?'DRAWER_CASH_IN':'DRAWER_CASH_OUT',b.commandId,[{account:debit,debit:b.amount,credit:0},{account:credit,debit:0,credit:b.amount}],now);
 await q.run('UPDATE lab_shifts SET version=version+1 WHERE tenant_id=? AND outlet_id=? AND id=?',...scope(s),r.id);
 return {id:b.commandId,shiftId:r.id,direction:b.direction,amount:b.amount,version:r.version+1,expected,atMs:now};
}
