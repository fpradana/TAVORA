import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,generateKeyPairSync,sign,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {offlineWorkspace,sqliteAdapter} from '../rc114/app/packages/poc-core/offline-workspace.js';
import {fixtureRequest,leasePayload} from '../rc114/app/apps/mobile/src/standalone-core.ts';
import {validateLease} from '../rc114/app/apps/mobile/src/offline-lease.ts';
import {standaloneProfileEnv} from '../rc114/app/scripts/android-acceptance.mjs';
const fixture=JSON.parse(readFileSync(new URL('../rc114/app/apps/mobile/src/standalone-fixture.json',import.meta.url)));
const hash=async s=>createHash('sha256').update(s).digest('hex');
const stream='a'.repeat(40);
const open=(file,key,existingOnly)=>{const d=new DatabaseSync(file);const raw={execAsync:async s=>d.exec(s),runAsync:async(s,...p)=>d.prepare(s).run(...p),getFirstAsync:async(s,...p)=>d.prepare(s).get(...p)??null,getAllAsync:async(s,...p)=>d.prepare(s).all(...p),closeAsync:async()=>d.close()};const db=sqliteAdapter(raw,()=>{});let stored=existingOnly?key:null;return offlineWorkspace({db,stream,crypto:{hash},id:randomUUID,request:fixtureRequest(fixture,stream),guard:()=>{},existingOnly,keyVault:{read:async()=>stored,create:async()=>(stored=key)}}).then(w=>({w,db}));};
test('bundled fixture supports every recipe through cash checkout and survives restart without a server',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'qa-')),file=join(dir,'q.db');
 const pair=generateKeyPairSync('ed25519');const key={publicKey:pair.publicKey.export({type:'spki',format:'pem'}),sign:async s=>sign(null,Buffer.from(s),pair.privateKey).toString('base64')};
 try{let {w,db}=await open(file,key,false);await w.open(100000);
  let total=0;for(const sel of fixture.lane.recipeSelections){const o=await w.create(randomUUID(),[{...sel,qty:1}]);await w.pay(o.id,randomUUID(),o.total);total+=o.total;}
  await db.dispose();({w,db}=await open(file,key,true));
  const s=await w.status();assert.equal(s.cash,total);assert.equal(s.opening,100000);assert.equal(s.orders.length,fixture.lane.recipeSelections.length);
  await assert.rejects(async()=>w.sync(),/ONLINE_LOGIN_REQUIRED/);await db.dispose();
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('on-device lease payload passes the existing signed lease validator',async()=>{
 const id=()=>randomUUID(),scope={tenantId:id(),outletId:id(),userId:id(),deviceId:id(),role:'CASH'};
 const payload=leasePayload({id:id(),scope,stream,catalogVersion:fixture.lane.catalogVersion,keyFingerprint:'b'.repeat(64),now:1000});
 const proof=JSON.stringify({publicKey:'c'.repeat(64),payload,signature:'d'.repeat(128)});
 assert.equal((await validateLease(proof,'c'.repeat(64),scope,stream,2000,()=>true)).expiresAt,1000+8*3600000);
});
test('standalone QA config is isolated and refused for production',()=>{
 const config=createRequire(import.meta.url)('../rc114/app/apps/mobile/app.config.js');
 const run=env=>{const old={...process.env};for(const k of Object.keys(process.env))if(/^(EXPO_|TAVORA_|APP_ENV|EAS_)/.test(k))delete process.env[k];Object.assign(process.env,env);try{return config({config:{}});}finally{process.env=old;}};
 const out=run(standaloneProfileEnv);assert.equal(out.android.package,'id.tavora.standaloneqa');assert.equal(out.android.allowBackup,false);assert.equal(out.extra.tavoraAcceptance,undefined);
 assert.throws(()=>run({...standaloneProfileEnv,APP_ENV:'production'}),/FORBIDDEN/);
 assert.throws(()=>run({EXPO_PUBLIC_STANDALONE_QA:'1'}),/STANDALONE_QA_FLAG_OUTSIDE_PROFILE/);
 assert.throws(()=>run({...standaloneProfileEnv,EXPO_PUBLIC_AUTH_API_URL:'https://example.com'}),/ISOLATED/);
});
