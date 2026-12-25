// Regenerates apps/mobile/src/standalone-fixture.json (then blank lane.streamId).
// Run from a throwaway COPY of rc114/app: node gen.mjs out.json  (writes synthetic SQLite data in the copy).
const {prepareUnified,createUnifiedServer}=await import(process.cwd()+'/apps/unified-lab/server.mjs');
const {setupOps}=await import(process.cwd()+'/scripts/ops-demo-setup.mjs');
const {writeFileSync,readFileSync}=await import('node:fs');
const lab=prepareUnified(process.cwd()+'/demo-data/unified-lab/'),server=createUnifiedServer(lab,{workspace:true});
await new Promise(r=>server.listen(4310,'127.0.0.1',r));
const base='http://127.0.0.1:4310';
try{const {creds,tokens}=await setupOps(base,lab.operatorToken,()=>{},{expandedBeta:true,richDemo:true,premiumDemo:true});
const t=creds.tenantId,o=creds.outletId;
const call=async(p,tok,b)=>{const r=await fetch(base+'/api/v1/'+p,{method:b?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:b&&JSON.stringify(b)});const v=await r.json();if(!r.ok)throw Error(p+' '+v.code);return v;};
const cash=(await call(`identity/${t}/login`,'x',{outletId:o,...creds.actors.CASH})).token;
const me=await call(`identity/${t}/me`,cash),c=await call(`catalog/${t}/outlets/${o}`,tokens.owner);
const d=await call(`merchant/${t}/devices/${o}`,tokens.owner,{name:'QA',kind:'TERMINAL'});
const cash2=(await call(`identity/${t}/login`,'x',{outletId:o,username:creds.actors.CASH.username,password:creds.actors.CASH.password,deviceId:d.id,deviceSecret:d.secret})).token;
const stock={rice:8000,water:16000,egg:60,noodles:6000,orange:5000,chicken:8000,peanut:1500,coffee:800,milk:4000,banana:3000,flour:2000};
await call(`offline/${t}/grant`,tokens.owner,{deviceId:d.id,userId:me.userId,catalogVersion:c.version,maxSales:500,maxAmount:100000000,inventoryMode:'FROZEN_RECIPE',stockAllocation:Object.entries(stock).map(([ingredientId,qty])=>({ingredientId,qty})),shiftMode:'SINGLE'});
const lane=await call(`offline/${t}/lane`,cash2);
writeFileSync(process.argv[2],JSON.stringify({lane,catalog:c,ids:{t,o,d:d.id,u:me.userId}}));
}finally{server.close();lab.db.close();}
