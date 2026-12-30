import { AuthError } from './auth.mjs';
import { CatalogError, emptyCatalog, validateCatalog, parseItemCSV, quote } from '../../rc114/app/packages/catalog-core/index.js';

export const configurationSchema = `
CREATE TABLE hub_outlet_details (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, address TEXT NOT NULL, business_hours TEXT NOT NULL,
 PRIMARY KEY(tenant_id,outlet_id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE hub_catalog_versions (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0), body TEXT NOT NULL,
 created_by TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,version), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE hub_financial_drafts (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0), body TEXT NOT NULL,
 effective_ms INTEGER NOT NULL CHECK(effective_ms>=0), created_by TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,version), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES auth_users(tenant_id,id)
);
CREATE TRIGGER hub_catalog_immutable_update BEFORE UPDATE ON hub_catalog_versions BEGIN SELECT RAISE(ABORT,'CATALOG_IMMUTABLE'); END;
CREATE TRIGGER hub_catalog_immutable_delete BEFORE DELETE ON hub_catalog_versions BEGIN SELECT RAISE(ABORT,'CATALOG_IMMUTABLE'); END;
CREATE TRIGGER hub_financial_immutable_update BEFORE UPDATE ON hub_financial_drafts BEGIN SELECT RAISE(ABORT,'FINANCIAL_DRAFT_IMMUTABLE'); END;
CREATE TRIGGER hub_financial_immutable_delete BEFORE DELETE ON hub_financial_drafts BEGIN SELECT RAISE(ABORT,'FINANCIAL_DRAFT_IMMUTABLE'); END;
`;

const collections = ['categories','items','variants','groups','options'];
const timezones = ['Asia/Jakarta','Asia/Makassar','Asia/Jayapura'];
const require = (condition, code, status = 400) => { if (!condition) throw new AuthError(code,status); };
const scope = s => [s.tenantId,s.outletId];
function exact(input, required, optional = []) {
  require(input && typeof input==='object' && !Array.isArray(input) && required.every(key=>Object.hasOwn(input,key)) && Object.keys(input).every(key=>required.includes(key)||optional.includes(key)), 'INVALID_FIELDS');
  return input;
}
function text(value, max, empty = false) {
  require(typeof value==='string' && value.trim().length<=max && (empty || value.trim().length>0) && !/[\x00-\x1f\x7f]/.test(value), 'INVALID_TEXT');
  return value.trim();
}
function integer(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  require(Number.isSafeInteger(value) && value>=min && value<=max, 'INVALID_NUMBER');
  return value;
}
function versionGuard(expected, actual) {
  integer(expected);
  require(expected===actual, 'VERSION_CONFLICT', 409);
  require(actual<Number.MAX_SAFE_INTEGER, 'VERSION_EXHAUSTED',409);
}
const manager = s => require(!s.deviceId && ['OWN','MGR'].includes(s.role), 'FORBIDDEN',403);
const owner = s => require(!s.deviceId && s.role==='OWN', 'FORBIDDEN',403);
const catalogReader = s => require(['OWN','MGR'].includes(s.role)||s.capabilities.includes('pos')||s.capabilities.includes('waiter'), 'FORBIDDEN',403);
const blankCatalog = () => Object.fromEntries(collections.map(key=>[key,[]]));
// The frozen validator/quote primitive requires its legacy envelope. Tax and other out-of-scope
// collections are structural inputs only; they are never persisted, exposed or used to calculate charges.
const envelope = catalog => ({...emptyCatalog(),...catalog});
function validatedCatalog(input) {
  exact(input,collections);
  const base=['id','name','active'];
  const keys={categories:[...base,'parentId','sortOrder'],items:[...base,'sku','categoryId','price','groupIds','taxClass'],variants:[...base,'itemId','price'],groups:[...base,'min','max','defaultOptionIds'],options:[...base,'groupId','price']};
  for(const key of collections){
    require(Array.isArray(input[key]) && input[key].length<=1000,'INVALID_COLLECTION');
    for(const record of input[key])exact(record,keys[key]);
  }
  let checked;
  try { checked=validateCatalog(envelope(input)); }
  catch(error){if(error instanceof CatalogError)throw new AuthError(error.code);throw error;}
  const result=Object.fromEntries(collections.map(key=>[key,checked[key]]));
  result.categories=checked.categories.map((row,i)=>({...row,sortOrder:integer(input.categories[i].sortOrder,0,1000000)})).sort((a,b)=>a.sortOrder-b.sortOrder||(a.id<b.id?-1:a.id>b.id?1:0));
  result.items=checked.items.map((row,i)=>({...row,taxClass:text(input.items[i].taxClass,80)}));
  result.groups=checked.groups.map((row,i)=>{
    const defaults=input.groups[i].defaultOptionIds;
    require(Array.isArray(defaults) && new Set(defaults).size===defaults.length && defaults.length<=row.max && (defaults.length===0||defaults.length>=row.min),'INVALID_DEFAULT_OPTIONS');
    require(defaults.every(id=>typeof id==='string' && checked.options.some(option=>option.id===id && option.groupId===row.id && (!row.active||option.active))),'INVALID_DEFAULT_OPTIONS');
    return {...row,defaultOptionIds:[...defaults]};
  });
  return result;
}

async function latestCatalog(q,s,revision) {
  const row=revision===undefined ? await q.get('SELECT version,body,at_ms FROM hub_catalog_versions WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1',...scope(s)) : await q.get('SELECT version,body,at_ms FROM hub_catalog_versions WHERE tenant_id=? AND outlet_id=? AND version=?',...scope(s),revision);
  if(!row){require(revision===undefined,'NOT_FOUND',404);return {version:0,catalog:blankCatalog(),publishedAt:null};}
  let catalog;
  try { catalog=validatedCatalog(JSON.parse(row.body)); } catch { throw Error('HUB_CATALOG_CORRUPT'); }
  return {version:row.version,catalog,publishedAt:row.at_ms};
}
async function latestFinancial(q,s,revision) {
  const row=revision===undefined ? await q.get('SELECT version,body,effective_ms,at_ms FROM hub_financial_drafts WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1',...scope(s)) : await q.get('SELECT version,body,effective_ms,at_ms FROM hub_financial_drafts WHERE tenant_id=? AND outlet_id=? AND version=?',...scope(s),revision);
  if(!row){require(revision===undefined,'NOT_FOUND',404);return {version:0,draft:null,operationalReady:false};}
  return {version:row.version,draft:{...JSON.parse(row.body),effectiveAt:row.effective_ms},createdAt:row.at_ms,operationalReady:false};
}
async function outlet(q,s) {
  const row=await q.get('SELECT o.id,o.version,o.name,o.code,o.timezone,o.mode,o.stock_policy,d.address,d.business_hours,t.currency FROM outlets o JOIN tenants t ON t.tenant_id=o.tenant_id LEFT JOIN hub_outlet_details d ON d.tenant_id=o.tenant_id AND d.outlet_id=o.id WHERE o.tenant_id=? AND o.id=?',...scope(s));
  require(row,'NOT_FOUND',404);
  return {id:row.id,version:row.version,name:row.name,code:row.code,timezone:row.timezone,mode:row.mode,address:row.address,businessHours:row.business_hours,currency:row.currency,stockPolicy:row.stock_policy,operationalReady:false};
}

// Each call is executed inside the identity service's single scoped authorization transaction.
export function createConfiguration(now,audit) {
  return {
    async readOutlet(q,s){manager(s);return outlet(q,s);},
    async readDisplayOutlet(q,s){const current=await outlet(q,s);return {name:current.name,address:current.address};},
    async saveOutlet(q,s,input){
      manager(s);exact(input,['expectedVersion','name','code','timezone','mode','address','businessHours']);
      const current=await outlet(q,s);versionGuard(input.expectedVersion,current.version);
      const name=text(input.name,100),code=text(input.code,24).toUpperCase(),address=text(input.address,200,true),hours=text(input.businessHours,200);
      require(/^[A-Z0-9_-]+$/.test(code),'INVALID_OUTLET_CODE');
      require(timezones.includes(input.timezone)&&['QUICK','FULL'].includes(input.mode),'INVALID_OUTLET');
      if(input.timezone!==current.timezone||input.mode!==current.mode)owner(s);
      const changed=await q.run('UPDATE outlets SET name=?,code=?,timezone=?,mode=?,version=version+1 WHERE tenant_id=? AND id=? AND version=?',name,code,input.timezone,input.mode,...scope(s),current.version);
      require(changed.changes===1,'VERSION_CONFLICT',409);
      await q.run('INSERT INTO hub_outlet_details VALUES(?,?,?,?) ON CONFLICT(tenant_id,outlet_id) DO UPDATE SET address=excluded.address,business_hours=excluded.business_hours',...scope(s),address,hours);
      await audit(q,s,'OUTLET_CONFIG_UPDATED',`${s.outletId}:${current.version+1}`);
      return outlet(q,s);
    },
    async readCatalog(q,s,revision){if(revision===undefined)catalogReader(s);else manager(s);return latestCatalog(q,s,revision);},
    async listCatalogVersions(q,s){
      manager(s);
      const rows=await q.all('SELECT version,created_by,at_ms FROM hub_catalog_versions WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC',...scope(s));
      return rows.map(r=>({version:r.version,createdBy:r.created_by,publishedAt:r.at_ms}));
    },
    async saveCatalog(q,s,input){
      manager(s);exact(input,['expectedVersion','catalog']);const previous=await latestCatalog(q,s);versionGuard(input.expectedVersion,previous.version);
      const catalog=validatedCatalog(input.catalog);
      for(const key of collections)require(previous.catalog[key].every(old=>catalog[key].some(next=>next.id===old.id)),'ARCHIVE_REQUIRED',409);
      const version=previous.version+1,publishedAt=now();
      require(previous.publishedAt===null || publishedAt>=previous.publishedAt,'CLOCK_CONFLICT',409);
      await q.run('INSERT INTO hub_catalog_versions VALUES(?,?,?,?,?,?)',...scope(s),version,JSON.stringify(catalog),s.userId,publishedAt);
      await audit(q,s,'CATALOG_PUBLISHED',`${s.outletId}:${version}`);
      return {version,catalog,publishedAt};
    },
    async importCatalogCsv(q,s,input){
      manager(s);exact(input,['expectedVersion','csv']);const previous=await latestCatalog(q,s);versionGuard(input.expectedVersion,previous.version);
      require(typeof input.csv==='string' && input.csv.length>0 && input.csv.length<=200000,'INVALID_CSV');
      let parsed;
      try { parsed=parseItemCSV(input.csv); } catch(error){ if(error instanceof CatalogError) throw new AuthError(error.code); throw error; }
      const next=structuredClone(previous.catalog);
      for(const row of parsed){
        if(!next.categories.some(c=>c.id===row.categoryId)){
          next.categories.push({id:row.categoryId,name:row.categoryId,active:true,parentId:null,sortOrder:next.categories.length+1});
        }
        const idx=next.items.findIndex(i=>i.id===row.id);
        const item={id:row.id,sku:row.sku,name:row.name,categoryId:row.categoryId,price:row.price,active:row.active,groupIds:idx>=0?next.items[idx].groupIds:[],taxClass:idx>=0?next.items[idx].taxClass:'standard'};
        if(idx>=0) next.items[idx]=item; else next.items.push(item);
      }
      const catalog=validatedCatalog(next);
      const version=previous.version+1,publishedAt=now();
      require(previous.publishedAt===null || publishedAt>=previous.publishedAt,'CLOCK_CONFLICT',409);
      await q.run('INSERT INTO hub_catalog_versions VALUES(?,?,?,?,?,?)',...scope(s),version,JSON.stringify(catalog),s.userId,publishedAt);
      await audit(q,s,'CATALOG_CSV_IMPORTED',`${s.outletId}:${version}:${parsed.length}`);
      return {version,catalog,publishedAt,importedCount:parsed.length};
    },
    async quoteCatalog(q,s,input){
      catalogReader(s);exact(input,['expectedVersion','itemId','qty'],['variantId','optionIds']);
      const current=await latestCatalog(q,s);versionGuard(input.expectedVersion,current.version);require(current.version>0,'CATALOG_REQUIRED',409);
      let priced;
      try{priced=quote(envelope(current.catalog),input);}catch(error){if(error instanceof CatalogError)throw new AuthError(error.code);throw error;}
      const subtotalIdr=(priced.price+priced.modifier)*priced.qty;integer(subtotalIdr);
      return {...priced,subtotalIdr,currency:'IDR',catalogVersion:current.version,operationalReady:false};
    },
    async readFinancial(q,s,revision){manager(s);return latestFinancial(q,s,revision);},
    async saveFinancial(q,s,input){
      manager(s);exact(input,['expectedVersion','name','taxBps','serviceBps','inclusive','basePolicy','roundingPolicy','effectiveAt']);
      const current=await latestFinancial(q,s);versionGuard(input.expectedVersion,current.version);
      const at=now(),effectiveAt=integer(input.effectiveAt,at),version=current.version+1;
      require(current.createdAt===undefined || at>=current.createdAt,'CLOCK_CONFLICT',409);
      require(typeof input.inclusive==='boolean','INVALID_FIELDS');
      const draft={name:text(input.name,100),taxBps:integer(input.taxBps,0,10000),serviceBps:integer(input.serviceBps,0,10000),inclusive:input.inclusive,basePolicy:text(input.basePolicy,200),roundingPolicy:text(input.roundingPolicy,200)};
      await q.run('INSERT INTO hub_financial_drafts VALUES(?,?,?,?,?,?,?)',...scope(s),version,JSON.stringify(draft),effectiveAt,s.userId,at);
      await audit(q,s,'FINANCIAL_DRAFT_CREATED',`${s.outletId}:${version}`);
      return latestFinancial(q,s,version);
    },
    async activateFinancial(q,s,input){
      owner(s);exact(input,['expectedVersion']);const current=await latestFinancial(q,s);versionGuard(input.expectedVersion,current.version);
      require(current.draft,'FINANCIAL_CONFIGURATION_REQUIRED',409);
      // No accepted approval records or approved calculation/rounding policy exist in this iteration.
      throw new AuthError('FINANCIAL_APPROVAL_REQUIRED',409);
    },
  };
}
