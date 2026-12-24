// Read-only operational presentation. No persistence, authorization or mutation.
import {matches} from './native-worklists.ts';
export function splitWorkspace(width:number,fontScale:number){
 const w=Number.isFinite(width)?Math.max(0,Math.floor(width)):0;
 const scale=Number.isFinite(fontScale)?Math.max(1,fontScale):1;
 const gap=16;const minimum=Math.ceil(330*scale);
 const split=w>=minimum*2+gap;
 const left=split?Math.floor((w-gap)*.46):w;
 const first=split?Math.max(minimum,Math.min(left,w-gap-minimum)):w;
 return {split,gap,first,second:split?w-gap-first:w};
}
export function pageWindow<T>(rows:readonly T[],requested:number,size=25){
 const limit=Number.isSafeInteger(size)&&size>=1&&size<=100?size:25;
 const pages=Math.max(1,Math.ceil(rows.length/limit));
 const page=Math.max(1,Math.min(pages,Number.isSafeInteger(requested)?requested:1));
 const start=(page-1)*limit,end=Math.min(start+limit,rows.length);
 return {page,pages,from:rows.length?start+1:0,to:end,total:rows.length,visible:rows.slice(start,end)};
}
type OrderView={id:string;status:string;total:number};
export function localOrderWorklist<T extends OrderView>(orders:readonly T[],query:string,status:string){
 const counts={open:0,paid:0,other:0};
 for(const o of orders){if(o.status==='OPEN')counts.open++;else if(o.status==='PAID')counts.paid++;else counts.other++;}
 return {counts,visible:orders.filter(o=>(!status||(status==='OTHER'?o.status!=='OPEN'&&o.status!=='PAID':o.status===status))&&matches(query,[o.id,o.status]))};
}
export function cashPreview(raw:string,total:number){
 if(!Number.isSafeInteger(total)||total<0||total>1e12||!/^\d+$/.test(raw))return null;
 const amount=Number(raw);if(!Number.isSafeInteger(amount)||amount>1e12)return null;
 return {received:amount,change:Math.max(0,amount-total),short:Math.max(0,total-amount),sufficient:amount>=total};
}
