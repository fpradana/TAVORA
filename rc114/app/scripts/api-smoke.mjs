import assert from 'node:assert/strict';
const base='http://127.0.0.1:4300/api/v1';
const tenant='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
async function get(path,status){const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(5000)});assert.equal(r.status,status,path);return r.json();}
try{const live=await get('/health',200);assert.equal(live.status,'live');assert.equal(live.service,'tavora-api','Expected NestJS API; SQLite bridge is not PostgreSQL evidence');const ready=await get('/health/ready',200);assert.equal(ready.status,'ready');assert.equal(ready.database,'connected');await get('/identity/'+tenant+'/me',401);await get('/catalog/'+tenant+'/outlets/'+tenant,401);console.log('PASS: liveness, runtime readiness, unauthenticated identity and catalog rejection. No data mutations.');}catch(e){console.error('API smoke failed:',e.code??e.name);process.exitCode=1;}
