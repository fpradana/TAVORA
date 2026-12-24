// Quantity reservations, not stock movements or accounting entries. Scope: dedicated terminal, immutable grant.
import {AuthError} from '../../packages/auth-core/index.js';
import {stable} from '../../packages/poc-core/core.js';
const scope=s=>[s.tenantId,s.outletId];
const rule=(ok,code,status=409)=>{if(!ok)throw new AuthError(code,status)};
export const allocationSchema=`
CREATE TABLE lab_offline_allocations(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,ingredient_id TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0 AND qty<=1000000000000),PRIMARY KEY(tenant_id,outlet_id,device_id,ingredient_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_recipe_grants(tenant_id,outlet_id,device_id),FOREIGN KEY(tenant_id,outlet_id,ingredient_id) REFERENCES lab_ingredients(tenant_id,outlet_id,id));
CREATE TABLE lab_offline_allocation_usage(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,ingredient_id TEXT NOT NULL,event_id TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),PRIMARY KEY(tenant_id,outlet_id,device_id,ingredient_id,event_id),FOREIGN KEY(tenant_id,outlet_id,device_id,ingredient_id) REFERENCES lab_offline_allocations(tenant_id,outlet_id,device_id,ingredient_id),FOREIGN KEY(tenant_id,event_id) REFERENCES sync_sales(tenant_id,event_id) DEFERRABLE INITIALLY DEFERRED);
${['lab_offline_allocations','lab_offline_allocation_usage'].flatMap(t=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${t}_${op.toLowerCase()} BEFORE ${op} ON ${t} BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_ALLOCATION'); END;`)).join('\n')}
CREATE VIEW lab_offline_reserved AS SELECT a.tenant_id,a.outlet_id,a.device_id,a.ingredient_id,a.qty-COALESCE((SELECT SUM(u.qty) FROM lab_offline_allocation_usage u WHERE u.tenant_id=a.tenant_id AND u.outlet_id=a.outlet_id AND u.device_id=a.device_id AND u.ingredient_id=a.ingredient_id),0) AS remaining FROM lab_offline_allocations a WHERE NOT EXISTS(SELECT 1 FROM lab_offline_seals s WHERE s.tenant_id=a.tenant_id AND s.outlet_id=a.outlet_id AND s.device_id=a.device_id);
CREATE TRIGGER offline_allocation_stock_guard BEFORE INSERT ON lab_stock_movements WHEN NEW.delta<0 BEGIN
 SELECT CASE WHEN COALESCE((SELECT SUM(delta) FROM lab_stock_movements WHERE tenant_id=NEW.tenant_id AND outlet_id=NEW.outlet_id AND ingredient_id=NEW.ingredient_id),0)+NEW.delta<COALESCE((SELECT SUM(remaining) FROM lab_offline_reserved WHERE tenant_id=NEW.tenant_id AND outlet_id=NEW.outlet_id AND ingredient_id=NEW.ingredient_id),0) THEN RAISE(ABORT,'OFFLINE_STOCK_RESERVED') END;
END;
`;
export function normalizeAllocation(input){
 rule(Array.isArray(input)&&input.length>0&&input.length<=100,'INVALID_OFFLINE_ALLOCATION',400);
 const result=input.map(x=>{rule(x&&Object.keys(x).length===2&&typeof x.ingredientId==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x.ingredientId)&&Number.isSafeInteger(x.qty)&&x.qty>0&&x.qty<=1e12,'INVALID_OFFLINE_ALLOCATION',400);return {ingredientId:x.ingredientId,qty:x.qty};}).sort((a,b)=>a.ingredientId.localeCompare(b.ingredientId));
 rule(new Set(result.map(x=>x.ingredientId)).size===result.length,'INVALID_OFFLINE_ALLOCATION',400);return result;
}
export async function allocationFor(q,s,deviceId){return (await q.all('SELECT ingredient_id AS ingredientId,qty FROM lab_offline_allocations WHERE tenant_id=? AND outlet_id=? AND device_id=?',...scope(s),deviceId)).sort((a,b)=>a.ingredientId.localeCompare(b.ingredientId));}
export async function reserveAllocation(q,s,deviceId,requested){
 const frozen=JSON.parse((await q.get('SELECT body FROM lab_offline_recipe_grants WHERE tenant_id=? AND outlet_id=? AND device_id=?',...scope(s),deviceId)).body);
 const ids=new Set(frozen.recipes.flatMap(r=>r.components.map(c=>c.ingredientId)));
 for(const x of requested){rule(ids.has(x.ingredientId),'OFFLINE_ALLOCATION_UNKNOWN_INGREDIENT');const physical=(await q.get('SELECT COALESCE(SUM(delta),0) qty FROM lab_stock_movements WHERE tenant_id=? AND outlet_id=? AND ingredient_id=?',...scope(s),x.ingredientId)).qty;const reserved=(await q.get('SELECT COALESCE(SUM(remaining),0) qty FROM lab_offline_reserved WHERE tenant_id=? AND outlet_id=? AND ingredient_id=?',...scope(s),x.ingredientId)).qty;rule(x.qty<=physical-reserved,'OFFLINE_ALLOCATION_INSUFFICIENT');await q.run('INSERT INTO lab_offline_allocations VALUES(?,?,?,?,?)',...scope(s),deviceId,x.ingredientId,x.qty);}
}
export async function consumeAllocation(q,s,eventId,components){
 const a=await allocationFor(q,s,s.deviceId);if(!a.length)return;
 for(const c of components){const r=await q.get('SELECT remaining FROM lab_offline_reserved WHERE tenant_id=? AND outlet_id=? AND device_id=? AND ingredient_id=?',...scope(s),s.deviceId,c.ingredientId);rule(r&&r.remaining>=c.qty,'OFFLINE_ALLOCATION_EXCEEDED');await q.run('INSERT INTO lab_offline_allocation_usage VALUES(?,?,?,?,?,?)',...scope(s),s.deviceId,c.ingredientId,eventId,c.qty);}
}
export const allocationEquals=(a,b)=>stable(a)===stable(b);
