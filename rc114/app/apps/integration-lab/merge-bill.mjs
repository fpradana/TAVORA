// Combined checkout, not a permanent merge of open orders. Preserve each historic quote.
import {AuthError} from '../../packages/auth-core/index.js';
import {sharedQuote,settleShared} from './finance.mjs';
import {requireNoPayment} from './payment-state.mjs';
const rule=(ok,code,status=400)=>{if(!ok)throw new AuthError(code,status);};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const money=n=>Number.isSafeInteger(n)&&n>0&&n<=1e12;
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
export async function mergeQuote(q,s,input,auth,paid=false){
 rule(exact(input,paid?['commandId','epoch','orders','expectedTotal','received']:['epoch','orders'])&&Array.isArray(input.orders)&&input.orders.length>=2&&input.orders.length<=8,'INVALID_MERGE');
 const seen=new Set(),parts=[];let sum=0n;
 for(const o of input.orders){
  rule(exact(o,['orderId','version'])&&id(o.orderId)&&Number.isSafeInteger(o.version)&&o.version>0&&!seen.has(o.orderId),'INVALID_MERGE');seen.add(o.orderId);
 }
 for(const o of input.orders){
  const {row,snap,totals}=await sharedQuote(q,s,o,auth);rule(!snap.delivery,'DELIVERY_ORDER_CHANGE_UNSUPPORTED',409);await requireNoPayment(q,s,row.id);
  rule(!await q.get("SELECT w.id FROM lab_waiter_requests w WHERE w.tenant_id=? AND w.outlet_id=? AND w.cancelled IS NULL AND json_extract(w.body,'$.tableId')=? AND NOT EXISTS (SELECT 1 FROM lab_shared_orders o WHERE o.tenant_id=w.tenant_id AND o.outlet_id=w.outlet_id AND o.request_id=w.id) AND NOT EXISTS (SELECT 1 FROM lab_shared_additions a WHERE a.tenant_id=w.tenant_id AND a.outlet_id=w.outlet_id AND a.request_id=w.id) LIMIT 1",s.tenantId,s.outletId,row.table_id),'MERGE_PENDING_REQUEST',409);
  sum+=BigInt(totals.total);parts.push({orderId:row.id,version:row.version,tableName:snap.tableName,totals});
 }
 rule(sum<=1000000000000n,'INVALID_MERGE');const total=Number(sum);
 if(paid){rule(money(input.expectedTotal)&&input.expectedTotal===total,'MERGE_QUOTE_CHANGED',409);rule(money(input.received)&&input.received>=total,'INSUFFICIENT_PAYMENT',409);}
 return {parts,total};
}
export async function mergeSettle(q,s,input,auth){
 const quote=await mergeQuote(q,s,input,auth,true),change=input.received-quote.total,receipts=[];
 // Same caller-owned DB transaction; no nested command, no partial commits.
 for(const [i,p] of quote.parts.entries()){
  const batch={id:input.commandId,index:i+1,count:quote.parts.length};
  receipts.push(await settleShared(q,s,{commandId:input.commandId,epoch:input.epoch,orderId:p.orderId,version:p.version,received:p.totals.total+(i===quote.parts.length-1?change:0)},auth,null,false,null,batch));
 }
 await auth.audit(q,s.tenantId,s.userId,'SHARED_MERGE_SETTLED',input.commandId,s.outletId);
 return {batchId:input.commandId,status:'PAID',amount:quote.total,received:input.received,change,receipts};
}
