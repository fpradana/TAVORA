import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {startBeta} from '../scripts/beta-local.mjs';import {launchCheck,parseLaunch} from '../scripts/beta-launch.mjs';
for(const clean of [false,true])test(`EA312 ${clean?'clean':'demo'}: reject matching-but-wrong metadata and operator mismatch without database writes`,async()=>{
 const dir=mkdtempSync(join(tmpdir(),'Tavora EA312 '));let rt;try{
 rt=await startBeta(dir,{port:0,clean});await rt.close();rt=null;
 const names=['OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json','OPERATOR_LOCAL.json'];const paths=names.map(n=>join(dir,n));const original=paths.map(p=>readFileSync(p));const db=readFileSync(join(dir,'control.sqlite'));const opts=parseLaunch(['--check','--existing-data',dir]);
 const check=()=>launchCheck(opts,{staffPort:0});
 const reject=async()=>{await assert.rejects(startBeta(dir,{port:0,existingOnly:true}),/^Error: BETA_CREDENTIAL_SCOPE_MISMATCH$/);assert.deepEqual(readFileSync(join(dir,'control.sqlite')),db);assert(!existsSync(join(dir,'RUNNING.lock')));};
 for(const p of paths.slice(0,2)){writeFileSync(p,JSON.stringify({...JSON.parse(readFileSync(p)),outletId:'wrong-outlet'}));}
 await reject();for(let i=0;i<2;i++)writeFileSync(paths[i],original[i]);
 writeFileSync(paths[2],'{bad');assert.equal((await check()).metadataOK,false);await reject();
 writeFileSync(paths[2],JSON.stringify({operatorToken:'0'.repeat(64)}));await reject();
 writeFileSync(paths[2],original[2]);assert.equal((await check()).status,'READY');rt=await startBeta(dir,{port:0,existingOnly:true});assert.equal((await fetch(rt.base+'/beta')).status,200);
 }finally{await rt?.close();rmSync(dir,{recursive:true,force:true});}
});
