// Read-only assessment on a verified unified snapshot. Never applies migration.
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {verify} from '../app/apps/unified-lab/backup.mjs';
import {businessDate,validPolicy,policyKey} from '../app/apps/integration-lab/business-date.mjs';
export function preview(snapshotDir,timezone,cutoffMinutes){
 if(!validPolicy(timezone,cutoffMinutes))throw Error('INVALID_PROPOSED_POLICY');
 verify(snapshotDir);
 const db=new DatabaseSync(join(snapshotDir,'control.sqlite'),{readOnly:true});
 let result;
 try{
  db.exec('PRAGMA query_only=ON');
  const has=n=>Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(n));
  if(!has('lab_finance_journal')||!has('lab_finance_closes')||!has('lab_finance_commands'))throw Error('FINANCE_SCHEMA_UNAVAILABLE');
  const outlets=db.prepare('SELECT tenant_id,id FROM outlets ORDER BY tenant_id,id').all();
  const items=outlets.map((o,i)=>{
   const rows=db.prepare('SELECT at_ms,period FROM lab_finance_journal WHERE tenant_id=? AND outlet_id=?').all(o.tenant_id,o.id);
   const closed=db.prepare('SELECT MAX(period) AS p FROM lab_finance_closes WHERE tenant_id=? AND outlet_id=?').get(o.tenant_id,o.id).p;
   const active=!!db.prepare('SELECT 1 FROM lab_finance_commands WHERE tenant_id=? AND outlet_id=? AND id=?').get(o.tenant_id,o.id,policyKey);
   let changes=0,closedAffected=0;const movements={};
   for(const r of rows){const proposed=businessDate(r.at_ms,timezone,cutoffMinutes).slice(0,7);if(proposed===r.period)continue;changes++;if(closed&&(proposed<=closed||r.period<=closed))closedAffected++;const key=`${r.period} -> ${proposed}`;movements[key]=(movements[key]??0)+1;}
   return {outletOrdinal:i+1,activated:active,journalEntries:rows.length,periodChanges:changes,closedPeriodAffected:closedAffected,closedThrough:closed,periodMovements:movements};
  });
  result={mode:'READ_ONLY_PREVIEW',proposal:{timezone,cutoffMinutes},migrationApplied:false,approvalRequired:true,outlets:items};
 }finally{db.close();}
 verify(snapshotDir);return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{if(process.argv.length!==5)throw Error('Usage: node qa/rc42-migration-preview.mjs <verified-snapshot-folder> <timezone> <cutoff-minutes>');if(!/^\d{1,4}$/.test(process.argv[4]))throw Error('INVALID_CUTOFF');console.log(JSON.stringify(preview(process.argv[2],process.argv[3],Number(process.argv[4])),null,2));}catch(e){console.error('PREVIEW BLOCKED:',e.message);process.exitCode=1;}}
