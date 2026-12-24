// Targeted source-document reconciliation. Same read-only snapshot as stock replay.
const fail=code=>{throw Error(code)};
const ok=(c,code)=>{if(!c)fail(code)};
const num=(v,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=1e12;
const parse=(v,c)=>{try{const b=JSON.parse(v);ok(b&&typeof b==='object'&&!Array.isArray(b),c);return b;}catch{fail(c)}};
const key=(...v)=>JSON.stringify(v);
const lines=(b,c)=>{ok(Array.isArray(b.lines)&&b.lines.length>0&&b.lines.length<=100,c);const m=new Map();for(const l of b.lines){ok(l&&typeof l.ingredientId==='string'&&l.ingredientId.length>0&&!m.has(l.ingredientId),c);m.set(l.ingredientId,l);}return m;};
export const procurementDiagnosticCodes=['PURCHASE_RECEIPT_MISMATCH','SUPPLIER_RETURN_MISMATCH','TRANSFER_DOCUMENT_MISMATCH','STOCK_COUNT_MISMATCH'];
export async function verifyProcurement(q,s,movements){
 const scope=[s.tenantId,s.outletId],poCode=procurementDiagnosticCodes[0],retCode=procurementDiagnosticCodes[1],trCode=procurementDiagnosticCodes[2],cntCode=procurementDiagnosticCodes[3];
 const orders=await q.all('SELECT id,status,version,body FROM lab_purchase_orders WHERE tenant_id=? AND outlet_id=?',...scope);
 const po=new Map();for(const r of orders){const b=parse(r.body,poCode),ls=lines(b,poCode);let total=0n,any=false,all=true;for(const l of ls.values()){ok(num(l.qty,1)&&num(l.received)&&l.received<=l.qty&&num(l.factor,1)&&num(l.unitCost,1)&&typeof l.unit==='string',poCode);total+=BigInt(l.qty)*BigInt(l.unitCost);any||=l.received>0;all&&=l.received===l.qty;}ok(num(r.version,1)&&num(b.total)&&BigInt(b.total)===total&&({PENDING:!any,OPEN:!any,PARTIAL:any&&!all,RECEIVED:all,CANCELLED:!all})[r.status]===true,poCode);po.set(r.id,{ls});}
 const receipts=new Map(),received=new Map(),returns=new Map();
 for(const m of movements.filter(m=>m.kind==='RECEIVE')){const b=parse(m.body,poCode),l=po.get(b.orderId)?.ls.get(m.ingredient_id);ok(l&&b.factor===l.factor&&b.unit===l.unit&&b.unitCost===l.unitCost&&num(b.qty,1),poCode);const k=key(b.orderId,m.ingredient_id);received.set(k,(received.get(k)??0n)+BigInt(b.qty));receipts.set(key(m.ref,m.ingredient_id),b);}
 for(const [id,{ls}] of po)for(const [i,l] of ls)ok((received.get(key(id,i))??0n)===BigInt(l.received),poCode);
 for(const m of movements.filter(m=>m.kind==='SUPPLIER_RETURN')){const b=parse(m.body,retCode),k=key(b.receiptId,m.ingredient_id),r=receipts.get(k);ok(r&&r.orderId===b.orderId&&num(b.qty,1)&&num(b.credit)&&BigInt(b.qty)*BigInt(r.factor)===-BigInt(m.delta)&&BigInt(b.qty)*BigInt(r.unitCost)===BigInt(b.credit),retCode);const n=(returns.get(k)??0n)+BigInt(b.qty);ok(n<=BigInt(r.qty),retCode);returns.set(k,n);}
 const transfers=await q.all('SELECT id,source,destination,status,version,body FROM lab_stock_transfers WHERE tenant_id=? AND (source=? OR destination=?)',s.tenantId,s.outletId,s.outletId);
 const transferRefs=new Set();for(const t of transfers){const b=parse(t.body,trCode),ls=lines(b,trCode);ok(t.source!==t.destination&&((t.status==='IN_TRANSIT'&&t.version===1)||(t.status==='RECEIVED'&&t.version===2)),trCode);const ms=await q.all("SELECT outlet_id,kind,ingredient_id,delta,body FROM lab_stock_movements WHERE tenant_id=? AND ref=? AND kind IN ('TRANSFER_OUT','TRANSFER_IN')",s.tenantId,t.id);const seen=new Set();for(const m of ms){const l=ls.get(m.ingredient_id),mb=parse(m.body,trCode),out=m.kind==='TRANSFER_OUT',k=key(m.kind,m.ingredient_id);ok(l&&num(l.qty,1)&&num(l.value)&&!seen.has(k)&&m.outlet_id===(out?t.source:t.destination)&&m.delta===(out?-l.qty:l.qty)&&mb.value===l.value&&(out?mb.destination===t.destination:t.status==='RECEIVED'&&mb.source===t.source),trCode);seen.add(k);}for(const i of ls.keys()){ok(seen.has(key('TRANSFER_OUT',i))&&seen.has(key('TRANSFER_IN',i))===(t.status==='RECEIVED'),trCode);}transferRefs.add(t.id);}
 for(const m of movements.filter(m=>['TRANSFER_OUT','TRANSFER_IN'].includes(m.kind)))ok(transferRefs.has(m.ref),trCode);
 const counts=await q.all('SELECT id,status,version,body FROM lab_stock_counts WHERE tenant_id=? AND outlet_id=?',...scope), countMap=new Map();
 for(const c of counts){const ls=lines(parse(c.body,cntCode),cntCode);ok((c.status==='PENDING'&&c.version===1)||(['APPLIED','REJECTED'].includes(c.status)&&c.version===2),cntCode);for(const l of ls.values())ok(num(l.expectedQty)&&num(l.countedQty)&&num(l.expectedRevision),cntCode);countMap.set(c.id,{status:c.status,ls});}
 const seenCounts=new Set();for(const m of movements.filter(m=>m.kind==='COUNT')){const c=countMap.get(m.ref),l=c?.ls.get(m.ingredient_id),k=key(m.ref,m.ingredient_id);ok(c?.status==='APPLIED'&&l&&!seenCounts.has(k)&&m.delta===l.countedQty-l.expectedQty,cntCode);seenCounts.add(k);}
 for(const [id,c] of countMap)for(const [i,l] of c.ls)ok(seenCounts.has(key(id,i))===(c.status==='APPLIED'&&l.countedQty!==l.expectedQty),cntCode);
 return {purchaseOrders:orders.length,transfers:transfers.length,stockCounts:counts.length};
}
