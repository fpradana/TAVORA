// Untrusted local report parser; no authenticity, date or outlet attestation.
const financeCodes=new Set(["DATABASE_INTEGRITY_FAILURE", "BETA_SCOPE_MISMATCH", "BETA_METADATA_INVALID", "SERVER_RUNNING_OR_STALE_LOCK", "JOURNAL_METADATA_INVALID", "JOURNAL_ENTRY_INVALID", "JOURNAL_ENTRY_UNBALANCED", "AP_RECONCILIATION_FAILED", "BANK_RECONCILIATION_FAILED", "CASH_RECONCILIATION_FAILED", "DRAWER_RECONCILIATION_FAILED", "OFFLINE_DRAWER_RECONCILIATION_FAILED", "TENDER_RECONCILIATION_FAILED", "SIM_CLEARING_RECONCILIATION_FAILED", "REFUND_RECONCILIATION_FAILED", "DRAWER_REFUND_RECONCILIATION_FAILED", "DRAWER_EXPENSE_RECONCILIATION_FAILED", "DRAWER_EXPENSE_INCONSISTENT", "DRAWER_TRANSFER_INCONSISTENT", "UNBALANCED_JOURNAL", "BALANCE_SHEET_MISMATCH", "FINANCE_LIMIT", "FINANCE_COMPLETION_REQUIRED", "LOCAL_FILE_OR_DATABASE_ERROR"]);
const inventoryCodes=new Set(["INVENTORY_PROFILE_REQUIRED", "STOCK_MOVEMENT_INVALID", "STOCK_NEGATIVE_OR_LIMIT", "STOCK_VALUE_UNKNOWN", "STOCK_JOURNAL_MISMATCH", "STOCK_ALLOCATION_INVALID", "STOCK_RESERVATION_EXCEEDS_BALANCE", "STOCK_OFFLINE_COST_MISMATCH", "PURCHASE_RECEIPT_MISMATCH", "SUPPLIER_RETURN_MISMATCH", "TRANSFER_DOCUMENT_MISMATCH", "STOCK_COUNT_MISMATCH", "LOCAL_FILE_OR_DATABASE_ERROR"]);
export const MAX_HEALTH_BYTES=16384;
const fail=()=>{throw Error('INVALID_HEALTH_REPORT')};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const count=v=>Number.isSafeInteger(v)&&v>=0;
const invCounts=['ingredients','movements','stockJournals','allocations','offlineCostEvents'];
const extraCounts=['purchaseOrders','transfers','stockCounts'];
export function parseHealthReport(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_HEALTH_BYTES)fail();
 let r;try{r=JSON.parse(text)}catch{fail()}
 if(!exact(r,['status','code','scope','checks'])||r.scope!=='COLD_SELECTED_OUTLET_HEALTH'||!exact(r.checks,['sqlite','finance','inventory']))fail();
 const {sqlite,finance,inventory}=r.checks;
 for(const [name,c] of Object.entries(r.checks)){
  if(c?.status==='NOT_RUN'){if(!exact(c,['status'])&&!(name==='inventory'&&exact(c,['status','code'])&&c.code==='FINANCE_COMPLETION_REQUIRED'))fail();continue;}
  if(c?.status==='BLOCKED'){if(!exact(c,['status','code'])||!(name==='sqlite'?c.code==='DATABASE_INTEGRITY_FAILURE':(name==='finance'?financeCodes:inventoryCodes).has(c.code)))fail();continue;}
  if(c?.status!=='VERIFIED')fail();
  const success={sqlite:'SQLITE_AND_SCOPE_OK',finance:'JOURNAL_AND_SUBLEDGER_CHECKS_OK',inventory:'STOCK_AND_RESERVATIONS_OK'}[name];
  const counts=name==='sqlite'?[]:name==='finance'?['journalEntries']:invCounts;
  const fields=['status','code',...counts];const expanded=name==='inventory'&&exact(c,[...fields,...extraCounts]);
  if(c.code!==success||(!exact(c,fields)&&!expanded)||![...counts,...(expanded?extraCounts:[])].every(k=>count(c[k])))fail();
 }
 if(sqlite.status!=='VERIFIED'&&(finance.status!=='NOT_RUN'||inventory.status!=='NOT_RUN'))fail();
 if(sqlite.status==='VERIFIED'&&finance.status==='NOT_RUN'&&inventory.status!=='NOT_RUN')fail();
 if(finance.code==='FINANCE_COMPLETION_REQUIRED'&&!(inventory.status==='NOT_RUN'&&inventory.code==='FINANCE_COMPLETION_REQUIRED'))fail();
 if(inventory.code==='FINANCE_COMPLETION_REQUIRED'&&finance.code!==inventory.code)fail();
 const all=Object.values(r.checks).every(c=>c.status==='VERIFIED');
 if(all?(r.status!=='VERIFIED'||r.code!=='SELECTED_CHECKS_OK'):(r.status!=='BLOCKED'||!new Set(['CHECKS_REQUIRE_REVIEW','PROFILE_NOT_READY','LOCAL_FILE_OR_DATABASE_ERROR','DATABASE_INTEGRITY_FAILURE','BETA_SCOPE_MISMATCH','BETA_METADATA_INVALID','SERVER_RUNNING_OR_STALE_LOCK']).has(r.code)))fail();
 if(r.code==='CHECKS_REQUIRE_REVIEW'&&(sqlite.status!=='VERIFIED'||finance.status==='NOT_RUN'))fail();
 if(r.code==='DATABASE_INTEGRITY_FAILURE'&&sqlite.status!=='BLOCKED')fail();
 if(['PROFILE_NOT_READY','BETA_SCOPE_MISMATCH','BETA_METADATA_INVALID','SERVER_RUNNING_OR_STALE_LOCK'].includes(r.code)&&Object.values(r.checks).some(c=>c.status!=='NOT_RUN'))fail();
 return r;
}
