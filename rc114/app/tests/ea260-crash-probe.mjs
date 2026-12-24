// Linux/Node SQLite process termination probe; no live database or native runtime.
import assert from 'node:assert/strict';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawnSync} from 'node:child_process';import {make} from '../packages/poc-core/node.js';
const dir=mkdtempSync(join(tmpdir(),'ea260-crash-'));const path=join(dir,'crash.sqlite');
const mode=process.argv[2];
if(mode==='child-before'||mode==='child-after')throw Error('invoke probe without args');
const moduleUrl=new URL('../packages/poc-core/node.js',import.meta.url).href;
function child(before){const source=`import {make} from ${JSON.stringify(moduleUrl)}; const e=await make(${JSON.stringify(path)},'crash-probe'); await e.pay({orderId:'order-1',commandId:'command-1',received:200000},${before?'()=>process.exit(77)':'undefined'});process.exit(78);`;return spawnSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8',timeout:15000});}
try{
 let e=await make(path,'crash-probe');try{await e.create({orderId:'order-1'});}finally{e.db.close();}
 const before=child(true);assert.equal(before.status,77,before.stderr);e=await make(path,'crash-probe');try{const s=await e.stats();assert.equal(s.paid,0);assert.equal(s.cash,0);assert.equal(s.pending,0);assert.equal(s.orders,1);}finally{e.db.close();}console.log('PASS abrupt process exit before COMMIT: payment, cash ledger, command and outbox rolled back');
 const after=child(false);assert.equal(after.status,78,after.stderr);e=await make(path,'crash-probe');try{const s=await e.stats(),pending=await e.pending();assert.equal(s.paid,1);assert.equal(s.pending,1);const p=await e.pay({orderId:'order-1',commandId:'command-1',received:200000});assert.equal(p.total,s.cash);assert.deepEqual(await e.stats(),s);assert.deepEqual(await e.pending(),pending);console.log('PASS abrupt exit after COMMIT: one payment, original outbox ID and exact replay preserved');}finally{e.db.close();}
}finally{rmSync(dir,{recursive:true,force:true});}
