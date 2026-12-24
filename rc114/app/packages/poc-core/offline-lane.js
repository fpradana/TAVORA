// Platform-neutral SQLite lane. Cryptography supplied by the caller.
import {stable,checkId} from './core.js';
export const manifestBody=rows=>stable(rows.map(r=>({seq:r.seq,id:r.id,hash:r.hash})));
export const eventMessage=e=>stable({protocol:1,id:e.id,seq:e.seq,hash:e.hash,body:e.body});
export async function signedEvent(e,sign){return {id:e.id,seq:e.seq,hash:e.hash,body:e.body,signature:await sign(eventMessage(e))};}
export const sealMessage=m=>stable({protocol:'TAVORA_OFFLINE_SEAL_V1',...m});
const rule=(ok,code)=>{if(!ok)throw Error(code)};
export const offlineShiftMessage=m=>stable({protocol:"TAVORA_OFFLINE_SHIFT_CLOSE_V1",...m});
const schema=`CREATE TABLE IF NOT EXISTS offline_local_lane(singleton INTEGER PRIMARY KEY CHECK(singleton=1),grant_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS offline_local_seal(singleton INTEGER PRIMARY KEY CHECK(singleton=1),manifest TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS offline_local_shift_open(singleton INTEGER PRIMARY KEY CHECK(singleton=1),opening INTEGER NOT NULL CHECK(opening>=0));
CREATE TABLE IF NOT EXISTS offline_local_shift_close(singleton INTEGER PRIMARY KEY CHECK(singleton=1),body TEXT NOT NULL CHECK(json_valid(body)));
CREATE TRIGGER IF NOT EXISTS local_shift_open_u BEFORE UPDATE ON offline_local_shift_open BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_SHIFT'); END;
CREATE TRIGGER IF NOT EXISTS local_shift_open_d BEFORE DELETE ON offline_local_shift_open BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_SHIFT'); END;
CREATE TRIGGER IF NOT EXISTS local_shift_close_u BEFORE UPDATE ON offline_local_shift_close BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_SHIFT'); END;
CREATE TRIGGER IF NOT EXISTS local_shift_close_d BEFORE DELETE ON offline_local_shift_close BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_SHIFT'); END;
CREATE TRIGGER IF NOT EXISTS local_shift_order BEFORE INSERT ON orders WHEN (SELECT json_extract(grant_json,'$.shiftMode') FROM offline_local_lane)='SINGLE' BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM offline_local_shift_open) OR EXISTS(SELECT 1 FROM offline_local_shift_close) THEN RAISE(ABORT,'OFFLINE_SHIFT_NOT_OPEN') END; END;
CREATE TRIGGER IF NOT EXISTS local_shift_payment BEFORE INSERT ON payments WHEN (SELECT json_extract(grant_json,'$.shiftMode') FROM offline_local_lane)='SINGLE' BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM offline_local_shift_open) OR EXISTS(SELECT 1 FROM offline_local_shift_close) THEN RAISE(ABORT,'OFFLINE_SHIFT_NOT_OPEN') END; END;
CREATE TABLE IF NOT EXISTS offline_local_cancels(order_id TEXT PRIMARY KEY REFERENCES orders(id),command_id TEXT NOT NULL UNIQUE,reason TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS local_cancel_immutable_u BEFORE UPDATE ON offline_local_cancels BEGIN SELECT RAISE(ABORT,'OFFLINE_CANCEL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_cancel_immutable_d BEFORE DELETE ON offline_local_cancels BEGIN SELECT RAISE(ABORT,'OFFLINE_CANCEL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_cancel_guard BEFORE INSERT ON offline_local_cancels BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM offline_local_lane) OR EXISTS(SELECT 1 FROM offline_local_seal) THEN RAISE(ABORT,'OFFLINE_CANCEL_UNAVAILABLE') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM orders WHERE id=NEW.order_id AND status='OPEN' AND kind='LOCAL') OR EXISTS(SELECT 1 FROM payments WHERE order_id=NEW.order_id) THEN RAISE(ABORT,'OFFLINE_CANCEL_NOT_OPEN') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM commands WHERE id=NEW.command_id) THEN RAISE(ABORT,'KEY_HASH_MISMATCH') END;
 END;
CREATE TRIGGER IF NOT EXISTS local_cancel_payment BEFORE INSERT ON payments WHEN EXISTS(SELECT 1 FROM offline_local_cancels WHERE order_id=NEW.order_id) BEGIN SELECT RAISE(ABORT,'OFFLINE_ORDER_CANCELLED'); END;
CREATE TRIGGER IF NOT EXISTS local_cancel_command BEFORE INSERT ON commands WHEN EXISTS(SELECT 1 FROM offline_local_cancels WHERE command_id=NEW.id) BEGIN SELECT RAISE(ABORT,'KEY_HASH_MISMATCH'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_immutable_u BEFORE UPDATE ON offline_local_lane BEGIN SELECT RAISE(ABORT,'OFFLINE_LANE_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_immutable_d BEFORE DELETE ON offline_local_lane BEGIN SELECT RAISE(ABORT,'OFFLINE_LANE_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_seal_immutable_u BEFORE UPDATE ON offline_local_seal BEGIN SELECT RAISE(ABORT,'OFFLINE_SEAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_seal_immutable_d BEFORE DELETE ON offline_local_seal BEGIN SELECT RAISE(ABORT,'OFFLINE_SEAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_order_delete BEFORE DELETE ON orders WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN SELECT RAISE(ABORT,'OFFLINE_LOCAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_order_edit BEFORE UPDATE OF id,owner,kind,snapshot,total ON orders WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN SELECT RAISE(ABORT,'OFFLINE_LOCAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_event_delete BEFORE DELETE ON outbox WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN SELECT RAISE(ABORT,'OFFLINE_LOCAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_event_edit BEFORE UPDATE OF seq,id,body,hash ON outbox WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN SELECT RAISE(ABORT,'OFFLINE_LOCAL_IMMUTABLE'); END;
CREATE TRIGGER IF NOT EXISTS local_lane_order BEFORE INSERT ON orders WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM offline_local_seal) THEN RAISE(ABORT,'OFFLINE_LANE_SEALED') END;
 SELECT CASE WHEN NEW.kind!='LOCAL' OR NEW.total<=0 OR json_extract(NEW.snapshot,'$.discount')!=0 OR EXISTS(SELECT 1 FROM json_each(NEW.snapshot,'$.lines') WHERE json_extract(value,'$.catalogVersion') IS NOT (SELECT json_extract(grant_json,'$.catalogVersion') FROM offline_local_lane) OR json_type(value,'$.itemId') IS NOT 'text' OR json_type(value,'$.optionIds') IS NOT 'array' OR json_type(value,'$.variantId') IS NULL) THEN RAISE(ABORT,'OFFLINE_LOCAL_CATALOG') END;
 SELECT CASE WHEN (SELECT count(*) FROM orders WHERE id NOT IN (SELECT order_id FROM offline_local_cancels))>=(SELECT json_extract(grant_json,'$.maxSales') FROM offline_local_lane) OR (SELECT COALESCE(sum(total),0) FROM orders WHERE id NOT IN (SELECT order_id FROM offline_local_cancels))+NEW.total>(SELECT json_extract(grant_json,'$.maxAmount') FROM offline_local_lane) THEN RAISE(ABORT,'OFFLINE_LOCAL_LIMIT') END;
 END;
CREATE TRIGGER IF NOT EXISTS local_lane_recipe_selection BEFORE INSERT ON orders WHEN (SELECT json_extract(grant_json,'$.inventoryMode') FROM offline_local_lane)='FROZEN_RECIPE' BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.snapshot,'$.lines') l WHERE NOT EXISTS(
  SELECT 1 FROM offline_local_lane g,json_each(g.grant_json,'$.recipeSelections') r
  WHERE json_extract(r.value,'$.itemId')=json_extract(l.value,'$.itemId')
  AND json_extract(r.value,'$.variantId') IS json_extract(l.value,'$.variantId')
  AND json_array_length(r.value,'$.optionIds')=json_array_length(l.value,'$.optionIds')
  AND NOT EXISTS(SELECT 1 FROM json_each(l.value,'$.optionIds') lo WHERE NOT EXISTS(SELECT 1 FROM json_each(r.value,'$.optionIds') ro WHERE ro.value=lo.value))
  AND NOT EXISTS(SELECT 1 FROM json_each(r.value,'$.optionIds') ro WHERE NOT EXISTS(SELECT 1 FROM json_each(l.value,'$.optionIds') lo WHERE lo.value=ro.value))
 )) THEN RAISE(ABORT,'OFFLINE_LOCAL_RECIPE_REQUIRED') END;
 END;
CREATE TRIGGER IF NOT EXISTS local_lane_stock BEFORE INSERT ON orders WHEN json_array_length((SELECT grant_json FROM offline_local_lane),'$.stockAllocation')>0 BEGIN
 SELECT CASE WHEN EXISTS(
 WITH lines AS (SELECT l.value AS line FROM orders o,json_each(o.snapshot,'$.lines') l WHERE o.id NOT IN (SELECT order_id FROM offline_local_cancels) UNION ALL SELECT value FROM json_each(NEW.snapshot,'$.lines')),
 needs AS (SELECT json_extract(c.value,'$.ingredientId') AS ingredientId,SUM(json_extract(c.value,'$.qty')*json_extract(l.line,'$.qty')) AS qty FROM lines l,offline_local_lane g,json_each(g.grant_json,'$.recipeComponents') r,json_each(r.value,'$.components') c
 WHERE json_extract(r.value,'$.selection.itemId')=json_extract(l.line,'$.itemId') AND json_extract(r.value,'$.selection.variantId') IS json_extract(l.line,'$.variantId') AND json_array_length(r.value,'$.selection.optionIds')=json_array_length(l.line,'$.optionIds') AND NOT EXISTS(SELECT 1 FROM json_each(l.line,'$.optionIds') lo WHERE NOT EXISTS(SELECT 1 FROM json_each(r.value,'$.selection.optionIds') ro WHERE ro.value=lo.value)) AND NOT EXISTS(SELECT 1 FROM json_each(r.value,'$.selection.optionIds') ro WHERE NOT EXISTS(SELECT 1 FROM json_each(l.line,'$.optionIds') lo WHERE lo.value=ro.value)) GROUP BY ingredientId)
 SELECT 1 FROM needs n WHERE n.qty>COALESCE((SELECT json_extract(a.value,'$.qty') FROM offline_local_lane g,json_each(g.grant_json,'$.stockAllocation') a WHERE json_extract(a.value,'$.ingredientId')=n.ingredientId),0)
 ) THEN RAISE(ABORT,'OFFLINE_LOCAL_STOCK_LIMIT') END;
 END;
CREATE TRIGGER IF NOT EXISTS local_lane_payment BEFORE INSERT ON outbox WHEN EXISTS(SELECT 1 FROM offline_local_lane) BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM offline_local_seal) THEN RAISE(ABORT,'OFFLINE_LANE_SEALED') END;
 SELECT CASE WHEN (SELECT count(*) FROM outbox)>=(SELECT json_extract(grant_json,'$.maxSales') FROM offline_local_lane) OR (SELECT COALESCE(sum(CAST(json_extract(body,'$.total') AS INTEGER)),0) FROM outbox)+CAST(json_extract(NEW.body,'$.total') AS INTEGER)>(SELECT json_extract(grant_json,'$.maxAmount') FROM offline_local_lane) THEN RAISE(ABORT,'OFFLINE_LOCAL_LIMIT') END;
 END;`;
export async function installOfflineLane(engine,g){
 rule(engine.mode==='LOCAL'&&g?.state==='ACTIVE'&&g.streamId===engine.stream&&Number.isSafeInteger(g.catalogVersion)&&g.catalogVersion>0&&Number.isSafeInteger(g.maxSales)&&g.maxSales>=1&&g.maxSales<=10000&&Number.isSafeInteger(g.maxAmount)&&g.maxAmount>0&&g.maxAmount<=1e12,'INVALID_LOCAL_GRANT');
 let recipes;
 if(g.inventoryMode!==undefined){rule(g.inventoryMode==='FROZEN_RECIPE'&&Array.isArray(g.recipeSelections)&&g.recipeSelections.length>0&&g.recipeSelections.length<=500,'INVALID_LOCAL_RECIPE_GRANT');const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);recipes=g.recipeSelections.map(r=>{rule(r&&id(r.itemId)&&(r.variantId===null||id(r.variantId))&&Array.isArray(r.optionIds)&&r.optionIds.every(id)&&new Set(r.optionIds).size===r.optionIds.length,'INVALID_LOCAL_RECIPE_GRANT');return {itemId:r.itemId,variantId:r.variantId,optionIds:[...r.optionIds].sort()};});recipes.sort((a,b)=>stable(a).localeCompare(stable(b)));rule(new Set(recipes.map(stable)).size===recipes.length,'INVALID_LOCAL_RECIPE_GRANT');}
 let allocation,recipeComponents;
 if(g.stockAllocation!==undefined||g.recipeComponents!==undefined){
 const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);const items=x=>{rule(Array.isArray(x)&&x.length>0&&x.length<=100,'INVALID_LOCAL_STOCK_GRANT');const out=x.map(c=>{rule(c&&id(c.ingredientId)&&Number.isSafeInteger(c.qty)&&c.qty>0&&c.qty<=1e12,'INVALID_LOCAL_STOCK_GRANT');return {ingredientId:c.ingredientId,qty:c.qty};}).sort((a,b)=>a.ingredientId.localeCompare(b.ingredientId));rule(new Set(out.map(c=>c.ingredientId)).size===out.length,'INVALID_LOCAL_STOCK_GRANT');return out;};
 rule(recipes&&Array.isArray(g.recipeComponents)&&g.recipeComponents.length===recipes.length,'INVALID_LOCAL_STOCK_GRANT');allocation=items(g.stockAllocation);recipeComponents=g.recipeComponents.map(r=>{rule(r?.selection&&Array.isArray(r.selection.optionIds),'INVALID_LOCAL_STOCK_GRANT');const selection={...r.selection,optionIds:[...r.selection.optionIds].sort()};rule(recipes.some(x=>stable(x)===stable(selection)),'INVALID_LOCAL_STOCK_GRANT');return {selection,components:items(r.components)};}).sort((a,b)=>stable(a.selection).localeCompare(stable(b.selection)));rule(new Set(recipeComponents.map(r=>stable(r.selection))).size===recipes.length,'INVALID_LOCAL_STOCK_GRANT');
 }
 rule(g.shiftMode===undefined||g.shiftMode==='SINGLE','INVALID_LOCAL_SHIFT_MODE');
 const grant=stable({...(g.shiftMode==='SINGLE'?{shiftMode:'SINGLE'}:{}),streamId:g.streamId,catalogVersion:g.catalogVersion,maxSales:g.maxSales,maxAmount:g.maxAmount,...(recipes?{inventoryMode:'FROZEN_RECIPE',recipeSelections:recipes,...(allocation?{stockAllocation:allocation,recipeComponents}:{})}:{})});
 const legacy=await engine.db.tx(async q=>await q.get("SELECT name FROM sqlite_master WHERE type='table' AND name='offline_local_lane'")&&!await q.get("SELECT name FROM sqlite_master WHERE type='table' AND name='offline_local_cancels'"));
 rule(!legacy,'LOCAL_LANE_UPGRADE_REQUIRED');
 await engine.db.init(schema);
 await engine.db.tx(async q=>{rule(!await q.get("SELECT name FROM sqlite_master WHERE type='table' AND name='pos_orders'"),'LOCAL_LANE_BASIC_ENGINE_ONLY');const old=await q.get('SELECT grant_json FROM offline_local_lane');if(old){rule(old.grant_json===grant,'LOCAL_GRANT_CONFLICT');return;}rule(!(await q.get('SELECT count(*) n FROM orders')).n&&!(await q.get('SELECT count(*) n FROM outbox')).n,'LOCAL_LANE_NOT_EMPTY');await q.run('INSERT INTO offline_local_lane VALUES(1,?)',grant);});
}
export async function sealOfflineLane(engine,crypto){
 const m=await engine.db.tx(async q=>{const lane=await q.get('SELECT grant_json FROM offline_local_lane');rule(lane,'LOCAL_GRANT_REQUIRED');const mode=JSON.parse(lane.grant_json).shiftMode; if(mode==='SINGLE')rule(await q.get('SELECT 1 FROM offline_local_shift_close'),'LOCAL_SHIFT_CLOSE_REQUIRED');const old=await q.get('SELECT manifest FROM offline_local_seal');if(old)return JSON.parse(old.manifest);
 rule(!(await q.get("SELECT count(*) n FROM orders WHERE status='OPEN' AND id NOT IN (SELECT order_id FROM offline_local_cancels)")).n,'LOCAL_OPEN_ORDERS');rule(!(await q.get("SELECT count(*) n FROM outbox WHERE status!='ACKED'")).n,'LOCAL_UNSYNCED');
 const rows=await q.all('SELECT seq,id,hash FROM outbox ORDER BY seq');rule(rows.every((r,i)=>r.seq===i+1),'LOCAL_SEQUENCE_GAP');const amount=(await q.get('SELECT COALESCE(sum(cash),0) n FROM ledger')).n;
 const manifest={streamId:engine.stream,lastSeq:rows.length,total:amount,digest:await crypto.hash(manifestBody(rows))};if(mode==='SINGLE'){const {opening,counted,reason,...closed}=JSON.parse((await q.get('SELECT body FROM offline_local_shift_close')).body);rule(stable(closed)===stable(manifest),'LOCAL_SHIFT_MANIFEST_MISMATCH');}await q.run('INSERT INTO offline_local_seal VALUES(1,?)',stable(manifest));return manifest;});
 return {...m,signature:await crypto.sign(sealMessage(m))};
}

// Cancellation is an immutable overlay, not deletion or a reversal of a paid sale.
export async function cancelOfflineOrder(engine,{orderId,commandId,reason}){
 checkId(orderId);checkId(commandId);rule(engine.mode==='LOCAL'&&typeof reason==='string'&&reason.trim().length>=3&&reason.length<=200&&!/[\x00-\x1f\x7f]/.test(reason),'INVALID_LOCAL_CANCEL');
 reason=reason.trim();return engine.db.tx(async q=>{
  rule(await q.get("SELECT name FROM sqlite_master WHERE type='table' AND name='offline_local_cancels'"),'LOCAL_GRANT_REQUIRED');
  const old=await q.get('SELECT * FROM offline_local_cancels WHERE command_id=?',commandId);
  if(old){rule(old.order_id===orderId&&old.reason===reason,'KEY_HASH_MISMATCH');return {orderId,commandId,status:'CANCELLED',reason};}
  const order=await q.get('SELECT * FROM orders WHERE id=?',orderId);rule(order&&order.owner===engine.stream,'ORDER_NOT_FOUND');
  rule(!await q.get('SELECT 1 FROM offline_local_cancels WHERE order_id=?',orderId),'OFFLINE_ORDER_CANCELLED');
  await q.run('INSERT INTO offline_local_cancels VALUES(?,?,?)',orderId,commandId,reason);
  return {orderId,commandId,status:'CANCELLED',reason};
 });
}

// Explicit operator-triggered report; never advances acknowledgement or clears local outbox.
export async function reportOfflineException(engine,crypto,send,{seq,reason}){
 rule(Number.isSafeInteger(seq)&&seq>0&&typeof reason==='string'&&reason.trim().length>=3&&reason.length<=200&&!/[\x00-\x1f\x7f]/.test(reason)&&typeof send==='function','INVALID_OFFLINE_EXCEPTION');
 const row=await engine.db.tx(q=>q.get("SELECT id,seq,body,hash FROM outbox WHERE seq=? AND status!='ACKED'",seq));rule(row,'LOCAL_PENDING_EVENT_REQUIRED');
 const result=await send({event:await signedEvent(row,crypto.sign),reason:reason.trim()});
 rule(result?.eventId===row.id&&result.eventHash===row.hash&&result.seq===row.seq&&['PENDING_EVIDENCE','ACCEPTED_EXACT','CONFLICTING_SERVER_EVENT'].includes(result.status),'INVALID_EXCEPTION_ACK');
 return result;
}

// One declared float and immutable count per dedicated lane; no clock or physical cash attestation.
const shiftMoney=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
export async function openOfflineShift(engine,opening){rule(engine.mode==='LOCAL'&&shiftMoney(opening),'INVALID_LOCAL_SHIFT_OPEN');return engine.db.tx(async q=>{const lane=await q.get('SELECT grant_json FROM offline_local_lane');rule(lane&&JSON.parse(lane.grant_json).shiftMode==='SINGLE','LOCAL_SHIFT_MODE_REQUIRED');const old=await q.get('SELECT opening FROM offline_local_shift_open');if(old){rule(old.opening===opening,'LOCAL_SHIFT_OPEN_CONFLICT');return {opening,status:await q.get('SELECT 1 FROM offline_local_shift_close')?'CLOSED':'OPEN'};}await q.run('INSERT INTO offline_local_shift_open VALUES(1,?)',opening);return {opening,status:'OPEN'};});}
export async function closeOfflineShift(engine,crypto,{counted,reason}){rule(engine.mode==='LOCAL'&&shiftMoney(counted)&&typeof reason==='string'&&reason.trim().length>=3&&reason.trim().length<=200&&!/[\x00-\x1f\x7f]/.test(reason),'INVALID_LOCAL_SHIFT_CLOSE');reason=reason.trim();const m=await engine.db.tx(async q=>{const open=await q.get('SELECT opening FROM offline_local_shift_open');rule(open,'LOCAL_SHIFT_NOT_OPEN');const old=await q.get('SELECT body FROM offline_local_shift_close');if(old){const m=JSON.parse(old.body);rule(m.counted===counted&&m.reason===reason,'LOCAL_SHIFT_CLOSE_CONFLICT');return m;}rule(!(await q.get("SELECT count(*) n FROM orders WHERE status='OPEN' AND id NOT IN (SELECT order_id FROM offline_local_cancels)")).n,'LOCAL_OPEN_ORDERS');const rows=await q.all('SELECT seq,id,hash FROM outbox ORDER BY seq');rule(rows.every((r,i)=>r.seq===i+1),'LOCAL_SEQUENCE_GAP');const total=(await q.get('SELECT COALESCE(sum(cash),0) n FROM ledger')).n;rule(shiftMoney(total)&&open.opening+total<=1e12&&counted>=open.opening,'LOCAL_FLOAT_SHORTAGE_UNSUPPORTED');const m={streamId:engine.stream,lastSeq:rows.length,total,digest:await crypto.hash(manifestBody(rows)),opening:open.opening,counted,reason};await q.run('INSERT INTO offline_local_shift_close VALUES(1,?)',stable(m));return m;});return {...m,signature:await crypto.sign(offlineShiftMessage(m))};}
