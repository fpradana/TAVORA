import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync,readdirSync,writeFileSync,readFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {spawnSync} from 'node:child_process';
import {parseLaunch,launchCheck,localPrivateIPs,advice} from '../scripts/beta-launch.mjs';
import {startBeta} from '../scripts/beta-local.mjs';
const make=()=>mkdtempSync(join(tmpdir(),'Tavora launch space '));
test('EA36 accepts explicit launch options only; LAN cannot be accidentally public',()=>{
 assert.equal(parseLaunch([]).lan,null);assert.equal(parseLaunch(['--lan','192.168.1.9']).lan,'192.168.1.9');
 for(const args of [['--lan'],['--lan','8.8.8.8'],['--lan','127.0.0.1'],['--existing-data'],['--existing-data','--check'],['--check','--open'],['--check','--check'],['--unknown']])assert.throws(()=>parseLaunch(args));
 assert.equal(parseLaunch(['--existing-data','folder with spaces']).existingOnly,true);
 assert.match(advice('EADDRINUSE'),/Ctrl\+C/);
});
test('EA36 reports private adapter IPs and blocks unassigned LAN address before provisioning',async()=>{
 const dir=make();try{const interfaces={wifi:[{address:'192.168.1.8',internal:false},{address:'8.8.8.8',internal:false}],lo:[{address:'127.0.0.1',internal:true}]};assert.deepEqual(localPrivateIPs(interfaces),['192.168.1.8']);
 const result=await launchCheck({...parseLaunch(['--lan','192.168.1.9']),dir},{staffPort:0,interfaces});assert.equal(result.status,'BLOCKED');assert.equal(result.lan.status,'BLOCKED');assert.deepEqual(readdirSync(dir),[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('EA36 explicit existing directory never provisions missing data; checks remain read-only',async()=>{
 const root=make();try{const dir=join(root,'missing');const result=await launchCheck(parseLaunch(['--existing-data',dir]),{staffPort:0});assert.equal(result.status,'BLOCKED');assert.equal(result.existingOK,false);assert(!existsSync(dir));const child=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/beta-launch.mjs',import.meta.url)),'--check','--existing-data',dir],{encoding:'utf8',cwd:root});assert.equal(child.status,1);assert.match(child.stdout,/PREFLIGHT: BLOCKED/);assert(!existsSync(dir));}finally{rmSync(root,{recursive:true,force:true});}
});
test('EA36 blocks occupied staff port and preserves foreign data',async()=>{
 const dir=make(),server=createServer();try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;const result=await launchCheck({...parseLaunch([]),dir},{staffPort:port});assert.equal(result.status,'BLOCKED');assert.equal(result.listener.status,'BLOCKED');await new Promise(r=>server.close(r));writeFileSync(join(dir,'foreign.txt'),'keep');assert.equal((await launchCheck({...parseLaunch([]),dir},{staffPort:0})).status,'BLOCKED');assert.equal(readFileSync(join(dir,'foreign.txt'),'utf8'),'keep');}finally{if(server.listening)await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
});
test('EA36 actual launcher rejects non-synthetic marker and retains database and lock state',async()=>{
 const dir=make();let rt;try{rt=await startBeta(dir,{port:0});await rt.close();rt=null;const marker=join(dir,'BETA_LOCAL_STATE.json');writeFileSync(marker,JSON.stringify({status:'READY',scope:'UNKNOWN'}));const before=readdirSync(dir).sort();await assert.rejects(startBeta(dir,{port:0}),/BETA_SETUP_INCOMPLETE/);assert.deepEqual(readdirSync(dir).sort(),before);assert.equal(JSON.parse(readFileSync(marker,'utf8')).scope,'UNKNOWN');}finally{await rt?.close();rmSync(dir,{recursive:true,force:true});}
});
