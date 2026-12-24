import {verifyProcurement,procurementDiagnosticCodes} from './procurement-diagnostics.mjs';
// Cold diagnostics only. Independent stock replay; no writes and no record content in output.
const fail=code=>{throw Error(code)};
const check=(condition,code)=>{if(!condition)fail(code)};
const limit=1000000000000n;
const qty=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&BigInt(n)<=limit;
const parse=(s,code)=>{try{const b=JSON.parse(s);check(b&&typeof b==='object'&&!Array.isArray(b),code);return b;}catch{fail(code)}};
const stockKinds=new Set(['OPENING','RECEIVE','CONSUME','COUNT','WASTE','TRANSFER_OUT','TRANSFER_IN','SUPPLIER_RETURN','PRODUCTION_OUT','PRODUCTION_IN']);
const key=(...x)=>JSON.stringify(x);
export const inventoryDiagnosticCodes=new Set(['INVENTORY_PROFILE_REQUIRED','STOCK_MOVEMENT_INVALID','STOCK_NEGATIVE_OR_LIMIT','STOCK_VALUE_UNKNOWN','STOCK_JOURNAL_MISMATCH','STOCK_ALLOCATION_INVALID','STOCK_RESERVATION_EXCEEDS_BALANCE','STOCK_OFFLINE_COST_MISMATCH',...procurementDiagnosticCodes]);
export async function verifyInventory(q,s){
 const scope=[s.tenantId,s.outletId],invalid='STOCK_MOVEMENT_INVALID';
 check(await q.get('SELECT 1 FROM lab_inventory_strict WHERE tenant_id=? AND outlet_id=?',...scope)&&await q.get('SELECT 1 FROM lab_inventory_enabled WHERE tenant_id=? AND outlet_id=?',...scope),'INVENTORY_PROFILE_REQUIRED');
 const ingredients=await q.all('SELECT id FROM lab_ingredients WHERE tenant_id=? AND outlet_id=?',...scope);
 const states=new Map(ingredients.map(r=>[r.id,{qty:0n,value:0n,reserved:0n}]));
 const movements=await q.all('SELECT id,ingredient_id,delta,kind,ref,body FROM lab_stock_movements WHERE tenant_id=? AND outlet_id=? ORDER BY rowid',...scope);
 const journals=await q.all('SELECT id,kind,ref,lines,period FROM lab_finance_journal WHERE tenant_id=? AND outlet_id=?',...scope);
 const byId=new Map(journals.map(j=>[j.id,j]));const productionJournals=new Set(),overheadUsed=new Map();const expected=new Set(),offline=new Map();let valueTotal=0n;
 for(const m of movements){
  const st=states.get(m.ingredient_id);check(st&&stockKinds.has(m.kind)&&typeof m.ref==='string'&&m.ref.length>0&&m.id===`${m.kind}:${m.ref}:${m.ingredient_id}`&&Number.isSafeInteger(m.delta)&&m.delta!==0&&BigInt(Math.abs(m.delta))<=limit,invalid);
  const b=parse(m.body,invalid),delta=BigInt(m.delta);let amount;
  if(delta>0n){
   if(m.kind==='RECEIVE'){check(qty(b.qty,1)&&qty(b.factor,1)&&qty(b.unitCost,1)&&BigInt(b.qty)*BigInt(b.factor)===delta,invalid);amount=BigInt(b.qty)*BigInt(b.unitCost);}
   else if(m.kind==='OPENING'||m.kind==='TRANSFER_IN'||m.kind==='PRODUCTION_IN'){check(qty(b.value), 'STOCK_VALUE_UNKNOWN');if(m.kind==='OPENING')check(b.qty===m.delta&&b.value>0,invalid);amount=BigInt(b.value);}
   else fail(invalid);
   st.value+=amount;
  }else{
   check(['CONSUME','COUNT','WASTE','TRANSFER_OUT','SUPPLIER_RETURN','PRODUCTION_OUT'].includes(m.kind),invalid);
   check(st.qty>=-delta,'STOCK_NEGATIVE_OR_LIMIT');amount=(st.value*(-delta)+st.qty/2n)/st.qty;
   if(m.kind==='TRANSFER_OUT'||m.kind==='PRODUCTION_OUT')check(qty(b.value)&&BigInt(b.value)===amount,invalid);
   st.value-=amount;
  }
  st.qty+=delta;check(st.qty>=0n&&st.qty<=limit&&st.value>=0n&&amount>=0n&&amount<=limit,'STOCK_NEGATIVE_OR_LIMIT');
  const jid=m.id;let lines;const dr=(account,n)=>({account,debit:Number(n),credit:0}),cr=(account,n)=>({account,debit:0,credit:Number(n)});
  if(m.kind==='OPENING')lines=[dr('INVENTORY',amount),cr('CAPITAL',amount)];
  else if(m.kind==='RECEIVE')lines=[dr('INVENTORY',amount),cr('GRNI',amount)];
  else if(m.kind==='TRANSFER_IN'||m.kind==='PRODUCTION_IN')lines=[dr('INVENTORY',amount),cr('TRANSFER_CLEARING',amount)];
  else if(m.kind==='TRANSFER_OUT'||m.kind==='PRODUCTION_OUT')lines=[dr('TRANSFER_CLEARING',amount),cr('INVENTORY',amount)];
  else if(m.kind==='CONSUME')lines=[dr('COOKING_COST',amount),cr('INVENTORY',amount)];
  else if(m.kind==='SUPPLIER_RETURN'){check(qty(b.credit),invalid);const credit=BigInt(b.credit);lines=[dr('GRNI',credit),cr('INVENTORY',amount),amount>credit?dr('RETURN_VARIANCE',amount-credit):cr('RETURN_VARIANCE',credit-amount)];}
  else lines=[dr('STOCK_LOSS',amount),cr('INVENTORY',amount)];
  lines=lines.filter(l=>l.debit||l.credit);const j=byId.get(jid);
  if(lines.length){let actual;try{actual=JSON.parse(j?.lines??'null')}catch{};check(j&&j.kind===m.kind&&j.ref===`${m.ref}:${m.ingredient_id}`&&Array.isArray(actual)&&actual.length===lines.length&&lines.every((l,i)=>actual[i]?.account===l.account&&actual[i]?.debit===l.debit&&actual[i]?.credit===l.credit),'STOCK_JOURNAL_MISMATCH');expected.add(jid);}
  else check(!j,'STOCK_JOURNAL_MISMATCH');
  if(m.kind==='CONSUME'&&m.ref.startsWith('offline:')){check(b.source==='OFFLINE_CASH'&&b.eventId===m.ref.slice(8)&&qty(b.cost)&&BigInt(b.cost)===amount,'STOCK_OFFLINE_COST_MISMATCH');offline.set(key(b.eventId,m.ingredient_id),{qty:-m.delta,cost:b.cost});}
 }
 for(const st of states.values())valueTotal+=st.value;
 let journalValue=0n;for(const j of journals){let lines;try{lines=JSON.parse(j.lines)}catch{fail('STOCK_JOURNAL_MISMATCH')};check(Array.isArray(lines),'STOCK_JOURNAL_MISMATCH');if(stockKinds.has(j.kind))check(expected.has(j.id),'STOCK_JOURNAL_MISMATCH');for(const l of lines){if(l?.account==='INVENTORY'){check(qty(l.debit)&&qty(l.credit)&&expected.has(j.id),'STOCK_JOURNAL_MISMATCH');journalValue+=BigInt(l.debit)-BigInt(l.credit);}}}
 check(journalValue===valueTotal,'STOCK_JOURNAL_MISMATCH');
 const allocations=await q.all('SELECT a.device_id,a.ingredient_id,a.qty,EXISTS(SELECT 1 FROM lab_offline_seals z WHERE z.tenant_id=a.tenant_id AND z.outlet_id=a.outlet_id AND z.device_id=a.device_id) sealed FROM lab_offline_allocations a WHERE a.tenant_id=? AND a.outlet_id=?',...scope);
 const usages=await q.all('SELECT u.device_id,u.ingredient_id,u.event_id,u.qty,s.device_id sale_device,s.outlet_id sale_outlet FROM lab_offline_allocation_usage u LEFT JOIN sync_sales s ON s.tenant_id=u.tenant_id AND s.event_id=u.event_id WHERE u.tenant_id=? AND u.outlet_id=?',...scope);
 const costs=await q.all('SELECT c.event_id,c.device_id,c.cost,c.body,s.device_id sale_device,s.outlet_id sale_outlet FROM lab_offline_costs c LEFT JOIN sync_sales s ON s.tenant_id=c.tenant_id AND s.event_id=c.event_id WHERE c.tenant_id=? AND c.outlet_id=?',...scope);
 const alloc=new Map(allocations.map(a=>[key(a.device_id,a.ingredient_id),{...a,used:0n}]));const usageKeys=new Set(),devices=new Set(allocations.map(a=>a.device_id));
 for(const u of usages){const a=alloc.get(key(u.device_id,u.ingredient_id)),m=offline.get(key(u.event_id,u.ingredient_id));check(a&&qty(u.qty,1)&&u.sale_device===u.device_id&&u.sale_outlet===s.outletId&&m?.qty===u.qty,'STOCK_ALLOCATION_INVALID');a.used+=BigInt(u.qty);usageKeys.add(key(u.device_id,u.event_id,u.ingredient_id));}
 for(const a of alloc.values()){check(qty(a.qty,1)&&a.used<=BigInt(a.qty)&&states.has(a.ingredient_id),'STOCK_ALLOCATION_INVALID');if(!a.sealed)states.get(a.ingredient_id).reserved+=BigInt(a.qty)-a.used;}
 for(const st of states.values())check(st.reserved<=st.qty,'STOCK_RESERVATION_EXCEEDS_BALANCE');
 const missingCosts=await q.get('SELECT 1 FROM sync_sales s JOIN lab_offline_recipe_grants g ON g.tenant_id=s.tenant_id AND g.outlet_id=s.outlet_id AND g.device_id=s.device_id LEFT JOIN lab_offline_costs c ON c.tenant_id=s.tenant_id AND c.event_id=s.event_id WHERE s.tenant_id=? AND s.outlet_id=? AND c.event_id IS NULL LIMIT 1',...scope);
 check(!missingCosts,'STOCK_OFFLINE_COST_MISMATCH');
 const seen=new Set();for(const c of costs){const b=parse(c.body,'STOCK_OFFLINE_COST_MISMATCH');check(c.sale_device===c.device_id&&c.sale_outlet===s.outletId&&qty(c.cost)&&Array.isArray(b.components)&&b.components.length>0,'STOCK_OFFLINE_COST_MISMATCH');let total=0n;for(const x of b.components){const k=key(c.event_id,x?.ingredientId),m=offline.get(k);check(m&&!seen.has(k)&&m.qty===x.qty&&m.cost===x.cost,'STOCK_OFFLINE_COST_MISMATCH');if(devices.has(c.device_id))check(usageKeys.has(key(c.device_id,c.event_id,x.ingredientId)),'STOCK_ALLOCATION_INVALID');seen.add(k);total+=BigInt(x.cost);}check(total===BigInt(c.cost),'STOCK_OFFLINE_COST_MISMATCH');}
 check(seen.size===offline.size,'STOCK_OFFLINE_COST_MISMATCH');
 // Verify the production batch against its linked immutable movements, not only the GL balance.
 const prod=movements.filter(m=>m.kind==='PRODUCTION_OUT'||m.kind==='PRODUCTION_IN');
 const hasProduction=await q.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lab_production_batches'");
 if(hasProduction){const batches=await q.all('SELECT id,body FROM lab_production_batches WHERE tenant_id=? AND outlet_id=?',...scope);const seen=new Set();for(const r of batches){const b=parse(r.body,invalid);const ms=prod.filter(m=>m.ref===r.id),ins=ms.filter(m=>m.kind==='PRODUCTION_OUT'),out=ms.filter(m=>m.kind==='PRODUCTION_IN');check(b.status==='POSTED'&&Array.isArray(b.inputs)&&b.inputs.length===ins.length&&out.length===1&&qty(b.actualYield,1)&&qty(b.plannedYield,1)&&qty(b.waste)&&b.yieldVariance===b.actualYield-b.plannedYield&&qty(b.totalCost),invalid);const used=new Set();let cost=0n;for(const x of b.inputs){const m=ins.find(z=>z.ingredient_id===x.ingredientId);check(m&&!used.has(m.id)&&qty(x.qty,1)&&qty(x.plannedQty,1)&&qty(x.cost)&&m.delta===-x.qty&&parse(m.body,invalid).value===x.cost,invalid);used.add(m.id);cost+=BigInt(x.cost);}const o=out[0];check(o.ingredient_id===b.outputId&&o.delta===b.actualYield&&parse(o.body,invalid).value===b.totalCost,invalid);
 if(b.costPolicy==='PAID_EXPENSE_AND_ABNORMAL_WASTE_V1'){
  const c=b.costing;check(c&&qty(c.materialCost)&&BigInt(c.materialCost)===cost&&qty(c.overheadAmount)&&qty(c.abnormalWaste)&&c.abnormalWaste<=b.waste&&qty(c.grossCost)&&qty(c.abnormalLoss),invalid);
  const gross=cost+BigInt(c.overheadAmount),den=BigInt(b.actualYield)+BigInt(c.abnormalWaste),loss=(gross*BigInt(c.abnormalWaste)+den/2n)/den;check(gross===BigInt(c.grossCost)&&loss===BigInt(c.abnormalLoss)&&gross-loss===BigInt(b.totalCost),invalid);
  const verifyJournal=(kind,ref,debit,credit,amount)=>{const jid=kind+':'+ref,j=byId.get(jid);check(j&&j.kind===kind&&j.ref===ref, 'STOCK_JOURNAL_MISMATCH');const ls=JSON.parse(j.lines);check(ls.length===2&&ls[0].account===debit&&ls[0].debit===amount&&ls[0].credit===0&&ls[1].account===credit&&ls[1].credit===amount&&ls[1].debit===0,'STOCK_JOURNAL_MISMATCH');productionJournals.add(jid);for(const m of ms){const mj=byId.get(m.id);if(mj)check(mj.period===j.period,'STOCK_JOURNAL_MISMATCH');}return j;};
  if(c.overheadAmount){check(typeof c.expenseId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(c.expenseId),invalid);const j=verifyJournal('PRODUCTION_OVERHEAD',r.id+':'+c.expenseId,'TRANSFER_CLEARING','OPERATING_EXPENSE',c.overheadAmount);const e=await q.get('SELECT status,body FROM lab_finance_expenses WHERE tenant_id=? AND outlet_id=? AND id=?',...scope,c.expenseId),orig=byId.get('EXPENSE:'+c.expenseId),eb=e?parse(e.body,invalid):null;check(e?.status==='PAID'&&eb?.payoutSource!=='DRAWER'&&qty(eb?.amount,1)&&orig?.kind==='EXPENSE'&&orig.ref===c.expenseId&&orig.period===j.period,invalid);const ls=JSON.parse(orig.lines);check(ls.length===2&&ls[0].account==='OPERATING_EXPENSE'&&ls[0].debit===eb.amount&&ls[0].credit===0&&ls[1].account==='CASH'&&ls[1].credit===eb.amount&&ls[1].debit===0,'STOCK_JOURNAL_MISMATCH');const used=(overheadUsed.get(c.expenseId)??0n)+BigInt(c.overheadAmount);check(used<=BigInt(eb.amount),invalid);overheadUsed.set(c.expenseId,used);}else check(c.expenseId===null,invalid);
  if(c.abnormalLoss)verifyJournal('PRODUCTION_ABNORMAL_WASTE',r.id,'STOCK_LOSS','TRANSFER_CLEARING',c.abnormalLoss);
 }else check(b.costPolicy==='ACTUAL_MATERIAL_ABSORPTION'&&!b.costing&&cost===BigInt(b.totalCost),invalid);for(const m of ms)seen.add(m.id);}check(seen.size===prod.length,invalid);}else check(prod.length===0,invalid);
 for(const j of journals)if(['PRODUCTION_OVERHEAD','PRODUCTION_ABNORMAL_WASTE'].includes(j.kind))check(productionJournals.has(j.id),'STOCK_JOURNAL_MISMATCH');
 const procurement=await verifyProcurement(q,s,movements);
 return {...procurement,ingredients:ingredients.length,movements:movements.length,stockJournals:expected.size,allocations:allocations.length,offlineCostEvents:costs.length};
}
