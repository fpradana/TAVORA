import {consumeAllocation} from './offline-allocation.mjs';
// Strict opt-in recipe snapshot per dedicated offline terminal; all writes share sync transaction.
import {AuthError} from '../../packages/auth-core/index.js';
import {stable} from '../../packages/poc-core/core.js';
import {consumeOfflineIngredients} from '../integration-lab/inventory.mjs';
const scope=s=>[s.tenantId,s.outletId];
const rule=(ok,code)=>{if(!ok)throw new AuthError(code,409)};
const selection=l=>stable({itemId:l.itemId,variantId:l.variantId??null,optionIds:[...(l.optionIds??[])].sort()});
export const offlineInventorySchema=`
CREATE TABLE lab_offline_recipe_grants(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,device_id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(tenant_id,outlet_id,device_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_grants(tenant_id,outlet_id,device_id));
CREATE TABLE lab_offline_costs(tenant_id TEXT NOT NULL,outlet_id TEXT NOT NULL,event_id TEXT NOT NULL,device_id TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>=0),body TEXT NOT NULL,PRIMARY KEY(tenant_id,event_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES lab_offline_recipe_grants(tenant_id,outlet_id,device_id),FOREIGN KEY(tenant_id,event_id) REFERENCES sync_sales(tenant_id,event_id) DEFERRABLE INITIALLY DEFERRED);
${['lab_offline_recipe_grants','lab_offline_costs'].flatMap(t=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${t}_${op.toLowerCase()} BEFORE ${op} ON ${t} BEGIN SELECT RAISE(ABORT,'IMMUTABLE_OFFLINE_INVENTORY'); END;`)).join('\n')}
`;
export async function freezeOfflineRecipes(q,s,deviceId,catalogVersion){
 const rows=await q.all('SELECT selection,version,body FROM lab_recipes r WHERE tenant_id=? AND outlet_id=? AND version=(SELECT MAX(version) FROM lab_recipes x WHERE x.tenant_id=r.tenant_id AND x.outlet_id=r.outlet_id AND x.selection=r.selection) ORDER BY selection LIMIT 501',...scope(s));
 rule(rows.length<=500,'OFFLINE_RECIPE_LIMIT');
 const recipes=rows.map(r=>({selection:r.selection,version:r.version,...JSON.parse(r.body)})).filter(r=>r.catalogVersion===catalogVersion);
 rule(recipes.length>0,'OFFLINE_RECIPE_REQUIRED');
 await q.run('INSERT INTO lab_offline_recipe_grants VALUES(?,?,?,?)',...scope(s),deviceId,stable({catalogVersion,recipes}));
}
export async function reconcileOfflineInventory(q,s,b,now){
 const grant=await q.get('SELECT body FROM lab_offline_recipe_grants WHERE tenant_id=? AND outlet_id=? AND device_id=?',...scope(s),s.deviceId);
 if(!grant)return; // legacy revenue-only lane, never report zero COGS as known.
 const frozen=JSON.parse(grant.body),map=new Map(frozen.recipes.map(r=>[r.selection,r])),qty=new Map(),versions=[];
 for(const l of b.snapshot.lines){const sel=selection(l),r=map.get(sel);rule(r&&r.catalogVersion===l.catalogVersion,'OFFLINE_RECIPE_REQUIRED');versions.push({selection:sel,version:r.version,qty:l.qty});for(const c of r.components){const n=(qty.get(c.ingredientId)??0n)+BigInt(c.qty)*BigInt(l.qty);rule(n>0n&&n<=1000000000000n,'OFFLINE_RECIPE_QUANTITY_LIMIT');qty.set(c.ingredientId,n);}}
 const components=[...qty].sort(([a],[b])=>a.localeCompare(b)).map(([ingredientId,n])=>({ingredientId,qty:Number(n)}));
 await consumeAllocation(q,s,b.eventId,components);
 const result=await consumeOfflineIngredients(q,s,b.eventId,components,versions,now);
 await q.run('INSERT INTO lab_offline_costs VALUES(?,?,?,?,?,?)',...scope(s),b.eventId,s.deviceId,result.cost,stable({catalogVersion:frozen.catalogVersion,versions,components:result.components,valuation:'MOVING_AVERAGE_AT_INGESTION'}));
}
