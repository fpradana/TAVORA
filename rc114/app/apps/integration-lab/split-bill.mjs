// Synthetic cash split: allocate existing served order, never clone inventory or kitchen records.
import {AuthError} from '../../packages/auth-core/index.js';
const rule=(ok,code,status=400)=>{if(!ok)throw new AuthError(code,status);};
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function allocateSplit(snap,groups,paid=false){
 const lines=snap.lines,t=snap.totals;
 rule(Array.isArray(lines)&&lines.length>=1&&lines.length<=100&&t&&[t.subtotal,t.net,t.discount,t.service,t.tax,t.total].every(money)&&t.discount===0&&t.net===t.subtotal&&t.total===t.net+t.service+t.tax&&t.net>0,'SPLIT_TOTAL_INVALID',409);
 rule(lines.every(l=>Number.isSafeInteger(l.qty)&&l.qty>0&&l.qty<=10000&&money(l.price)&&money(l.modifier??0)),'SPLIT_TOTAL_INVALID',409);
 rule(lines.reduce((sum,l)=>sum+BigInt(l.qty)*(BigInt(l.price)+BigInt(l.modifier??0)),0n)===BigInt(t.net),'SPLIT_TOTAL_INVALID',409);
 rule(Array.isArray(groups)&&groups.length>=2&&groups.length<=8,'INVALID_SPLIT');
 const remaining=lines.map(l=>l.qty);let cumulative=0n,prevService=0n,prevTax=0n,received=0n;
 const parts=groups.map((g,i)=>{
  rule(exact(g,paid?['quantities','expectedTotal','received']:['quantities'])&&Array.isArray(g.quantities)&&g.quantities.length===lines.length,'INVALID_SPLIT');
  let subtotal=0n;
  g.quantities.forEach((n,j)=>{rule(Number.isSafeInteger(n)&&n>=0&&n<=remaining[j],'INVALID_SPLIT_QUANTITY');remaining[j]-=n;subtotal+=BigInt(n)*(BigInt(lines[j].price)+BigInt(lines[j].modifier??0));});
  rule(subtotal>0n,'EMPTY_SPLIT');cumulative+=subtotal;
  const svc=cumulative*BigInt(t.service)/BigInt(t.net),tax=cumulative*BigInt(t.tax)/BigInt(t.net);
  const total=Number(subtotal+svc-prevService+tax-prevTax);
  const p={number:i+1,quantities:[...g.quantities],subtotal:Number(subtotal),service:Number(svc-prevService),tax:Number(tax-prevTax),total};prevService=svc;prevTax=tax;
  if(paid){rule(money(g.expectedTotal)&&g.expectedTotal===total,'SPLIT_QUOTE_CHANGED',409);rule(money(g.received)&&g.received>=total,'SPLIT_INSUFFICIENT_PAYMENT',409);received+=BigInt(g.received);p.received=g.received;p.change=g.received-total;}
  return p;
 });
 rule(remaining.every(n=>n===0),'SPLIT_UNALLOCATED_QUANTITY');rule(parts.reduce((n,p)=>n+p.total,0)===t.total,'SPLIT_TOTAL_INVALID',409);
 rule(received<=1000000000000n,'INVALID_SETTLEMENT');
 return {parts,total:t.total,...(paid?{received:Number(received),change:Number(received)-t.total}:{})};
}
