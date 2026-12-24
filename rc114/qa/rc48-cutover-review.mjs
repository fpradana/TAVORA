// Read-only cutover assessment. No migration, authorization or ledger writes.
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verify} from '../app/apps/unified-lab/backup.mjs';
import {businessDate,validPolicy,policyStatus,readBusinessPolicy} from '../app/apps/integration-lab/business-date.mjs';
import {verifyJournalEntries} from '../app/apps/integration-lab/finance.mjs';
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const add=(map,key,debit,credit)=>{const a=map.get(key)??{debit:0n,credit:0n};a.debit+=debit;a.credit+=credit;map.set(key,a);};
const serial=map=>Object.fromEntries([...map].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,{debit:v.debit.toString(),credit:v.credit.toString()}]));
export async function review(snapshotDir,timezone,cutoffMinutes){
 if(!validPolicy(timezone,cutoffMinutes))throw Error('INVALID_PROPOSED_POLICY');
 verify(snapshotDir);const file=join(snapshotDir,'control.sqlite'),manifest=join(snapshotDir,'manifest.json'),before=[digest(file),digest(manifest)];
 const db=new DatabaseSync(file,{readOnly:true});const items=[];
 try{db.exec('PRAGMA query_only=ON');const q={get:(sql,...args)=>db.prepare(sql).get(...args),all:(sql,...args)=>db.prepare(sql).all(...args)};
 const outlets=q.all('SELECT tenant_id,id FROM outlets ORDER BY tenant_id,id');
 for(const [i,o] of outlets.entries()){
  const s={tenantId:o.tenant_id,outletId:o.id};const blockers=[];const item={outletOrdinal:i+1,blockers};items.push(item);
  let status;try{status=await policyStatus(q,s);item.policy={version:status.version,periodBasis:status.periodBasis,timezone:status.timezone,cutoffMinutes:status.cutoffMinutes};}catch{blockers.push('INVALID_CURRENT_POLICY');continue;}
  if(status.version===1)blockers.push('POLICY_ALREADY_LOCKED');
  if(!status.canActivate&&status.version===0)blockers.push('EXISTING_ACTIVITY_REQUIRES_ACCOUNTING_APPROVAL');
  if(status.periodBasis==='UNACTIVATED')blockers.push('CURRENT_POLICY_NOT_ACTIVATED');
  try{await readBusinessPolicy(q,s);await verifyJournalEntries(q,s);}catch{blockers.push('CURRENT_LEDGER_OR_POLICY_UNVERIFIED');continue;}
  const rows=q.all('SELECT at_ms,period,lines FROM lab_finance_journal WHERE tenant_id=? AND outlet_id=?',s.tenantId,s.outletId);
  const closed=q.get('SELECT MAX(period) AS p FROM lab_finance_closes WHERE tenant_id=? AND outlet_id=?',s.tenantId,s.outletId).p;
  const current=new Map(),proposed=new Map(),moves=new Map();let moved=0,touchesClosed=0;
  for(const row of rows){const target=businessDate(row.at_ms,timezone,cutoffMinutes).slice(0,7);let debit=0n,credit=0n;for(const l of JSON.parse(row.lines)){debit+=BigInt(l.debit);credit+=BigInt(l.credit);add(current,`${row.period}/${l.account}`,BigInt(l.debit),BigInt(l.credit));add(proposed,`${target}/${l.account}`,BigInt(l.debit),BigInt(l.credit));}if(target!==row.period){moved++;if(closed&&(target<=closed||row.period<=closed))touchesClosed++;add(moves,`${row.period} -> ${target}`,debit,credit);}}
  if(touchesClosed)blockers.push('CLOSED_PERIOD_RECLASSIFICATION');
  const accounts=new Set([...current.keys(),...proposed.keys()]);const delta=new Map();for(const key of accounts){const a=current.get(key)??{debit:0n,credit:0n},b=proposed.get(key)??{debit:0n,credit:0n};if(a.debit!==b.debit||a.credit!==b.credit)add(delta,key,b.debit-a.debit,b.credit-a.credit);}
  Object.assign(item,{journalEntries:rows.length,periodChanges:moved,closedPeriodAffected:touchesClosed,closedThrough:closed,periodMovementGross:serial(moves),accountPeriodDelta:serial(delta),eligibleForExistingEmptyOutletActivation:status.canActivate&&status.version===0&&blockers.length===0});
 }
 }finally{db.close();}
 verify(snapshotDir);if(digest(file)!==before[0]||digest(manifest)!==before[1])throw Error('SNAPSHOT_CHANGED_DURING_REVIEW');
 return {mode:'READ_ONLY_CUTOVER_ASSESSMENT',proposal:{timezone,cutoffMinutes},snapshotSha256:before[0],migrationApplied:false,approvalRequired:true,amountUnit:'IDR integer strings; debit/credit are separate gross ledger movements, not revenue',outlets:items};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{if(process.argv.length!==5||!/^\d{1,4}$/.test(process.argv[4]))throw Error('Usage: node qa/rc48-cutover-review.mjs <verified-snapshot> <timezone> <cutoff-minutes>');console.log(JSON.stringify(await review(process.argv[2],process.argv[3],Number(process.argv[4])),null,2));}catch(e){console.error('REVIEW BLOCKED:',e.message);process.exitCode=1;}}
