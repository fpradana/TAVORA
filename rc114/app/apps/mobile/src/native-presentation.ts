// Presentation only. No network request, session credential, or ledger mutation.
import {matches} from './native-worklists.ts';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const money=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=1e12;
const isName=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=1000&&!/[\x00-\x1f\x7f]/.test(v);
export type ReceiptSummary={orderId:string;tableName:string;amount:number;received:number;change:number};
export type ReceiptList={receipts:ReceiptSummary[];truncated:boolean};
export function parseReceiptList(raw:unknown):ReceiptList {
 const fail=()=>{throw Error('Riwayat struk tidak valid. Muat ulang sebelum membuka detail.');};
 if(!raw||typeof raw!=='object')return fail();
 const r=raw as Partial<ReceiptList>;
 if(typeof r.truncated!=='boolean'||!Array.isArray(r.receipts)||r.receipts.length>100)return fail();
 const seen=new Set<string>();const receipts:ReceiptSummary[]=[];
 for(const entry of r.receipts){
  if(!entry||typeof entry.orderId!=='string'||!uuid.test(entry.orderId)||seen.has(entry.orderId)||!isName(entry.tableName)||!money(entry.amount)||!money(entry.received)||!money(entry.change)||entry.received-entry.amount!==entry.change)return fail();
  seen.add(entry.orderId);receipts.push({orderId:entry.orderId,tableName:entry.tableName,amount:entry.amount,received:entry.received,change:entry.change});
 }
 return {receipts,truncated:r.truncated};
}
export function receiptWorklist(list:ReceiptList,query:string){
 const visible=list.receipts.filter(r=>matches(query,[r.tableName,r.orderId]));
 return {visible,loaded:list.receipts.length,total:visible.reduce((sum,r)=>sum+r.amount,0),truncated:list.truncated};
}
// Use measured inner container width (not screen orientation). Increase minimum
// card width with font scale. Never create zero/negative columns or widths.
export function adaptiveGrid(width:number,fontScale:number,maxColumns=3){
 const w=Number.isFinite(width)?Math.max(0,Math.floor(width)):0;
 const scale=Number.isFinite(fontScale)?Math.max(1,fontScale):1;
 const limit=Number.isFinite(maxColumns)?Math.max(1,Math.min(3,Math.floor(maxColumns))):1;
 const gap=12,min=280*scale;
 const columns=Math.max(1,Math.min(limit,Math.floor((w+gap)/(min+gap))));
 return {columns,gap,itemWidth:Math.max(0,Math.floor((w-gap*(columns-1))/columns))};
}
