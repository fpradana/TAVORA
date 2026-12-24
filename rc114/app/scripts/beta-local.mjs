// Closed synthetic pilot. Never bind this server beyond loopback.
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync,unlinkSync,openSync,closeSync,readdirSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {randomUUID,randomBytes} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {prepareUnified,createUnifiedServer} from '../apps/unified-lab/server.mjs';
import {createCustomerLan,privateIPv4} from '../apps/unified-lab/customer-lan.mjs';
import {setupOps} from './ops-demo-setup.mjs';
import {setupOfflineMobile} from './offline-mobile-demo-setup.mjs';
import {demoDates,seedRichHistory} from './beta-rich-history.mjs';
import {seedCommercialHistory} from './beta-commercial-history.mjs';
import {provisionCleanCustomer,cleanCustomerScope} from './ea100-customer-service.mjs';
import {seedLiveService} from './beta-live-service.mjs';
import {inspectPathChain,inspectOwnedFiles} from './beta-file-safety.mjs';
import {readExistingCredentials,verifyExistingDatabaseScope} from './beta-existing-scope.mjs';
const marker='BETA_LOCAL_STATE.json';
function writeLocal(dir,name,value){const p=join(dir,name),tmp=p+'.next';writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});renameSync(tmp,p);}
function load(dir,name){return JSON.parse(readFileSync(join(dir,name),'utf8'));}
export async function startBeta(dir,{port=4310,existingOnly=false,demoLogin=false,richDemo=false,commercialDemo=false,premiumDemo=false,liveDemo=false,restaurantDemo=false,customerLan=null,clean=false,customerOrders=false}={}){
 if(clean&&(richDemo||commercialDemo||premiumDemo||liveDemo||restaurantDemo))throw Error('CLEAN_PROFILE_CONFLICT');
 if(customerLan&&!privateIPv4(customerLan.host))throw Error('LAN_PRIVATE_IPV4_REQUIRED');
 if(restaurantDemo&&(!premiumDemo||!liveDemo))throw Error('RESTAURANT_DEMO_REQUIRES_LIVE');
 if(liveDemo&&!premiumDemo)throw Error('LIVE_DEMO_REQUIRES_PREMIUM');
 dir=inspectPathChain(dir);
 if(existingOnly&&!existsSync(join(dir,marker)))throw Error('BETA_EXISTING_DATA_NOT_FOUND');
 mkdirSync(dir,{recursive:true,mode:0o700});if(!lstatSync(dir).isDirectory())throw Error('BETA_DIRECTORY_NOT_REGULAR');
 const lock=join(dir,'RUNNING.lock');let fd;
 try{fd=openSync(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Error('BETA_ALREADY_RUNNING_OR_STALE_LOCK');throw e;}
 closeSync(fd);let lab,server,lan,customerScope=null,stopped=false;
 const close=async()=>{if(stopped)return;stopped=true;try{await lan?.close();if(server?.listening){await new Promise(r=>{server.close(r);server.closeAllConnections();});}}finally{try{lab?.db.close();}finally{unlinkSync(lock);}}};
 try{
  inspectOwnedFiles(dir);
  const existing=existsSync(join(dir,marker));
  if(existing){if(!lstatSync(join(dir,marker)).isFile()||load(dir,marker).status!=='READY'||load(dir,marker).scope!=='SYNTHETIC_ONLY'||(load(dir,marker).profile!==undefined&&load(dir,marker).profile!=='CLEAN'))throw Error('BETA_SETUP_INCOMPLETE_PRESERVE_DATA');for(const f of ['control.sqlite','OPERATOR_LOCAL.json','OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json'])if(!existsSync(join(dir,f))||!lstatSync(join(dir,f)).isFile())throw Error('BETA_SETUP_INCOMPLETE_PRESERVE_DATA');}
  else if(existingOnly)throw Error('BETA_EXISTING_DATA_NOT_FOUND');
  else if(readdirSync(dir).some(x=>x!=='RUNNING.lock'))throw Error('BETA_DIRECTORY_NOT_EMPTY');
  if(existing){const storedClean=load(dir,marker).profile==='CLEAN';if(clean&&!storedClean)throw Error('CLEAN_PROFILE_CONFLICT');clean=storedClean;}
  if(customerOrders&&!clean)throw Error('CUSTOMER_SERVICE_CLEAN_ONLY');
  // Validate existing metadata before opening/migrating SQLite. No secrets in errors.
  if(existing){const credentials=readExistingCredentials(dir,clean);verifyExistingDatabaseScope(dir,credentials);}
  // Reserve the actual listener before any database or marker mutation. A port
  // conflict is now safely retryable; no probe-to-bind race.
  const starting=(req,res)=>{res.writeHead(503,{'Cache-Control':'no-store','Content-Type':'application/json'});res.end(JSON.stringify({code:'BETA_STARTING'}));};
  server=createServer(starting);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  // Mark before provisioning; never automatically retry an ambiguous mutation.
  if(!existing)writeLocal(dir,marker,{status:'SETUP_IN_PROGRESS',scope:'SYNTHETIC_ONLY',...(clean?{profile:'CLEAN'}:{})});
  const dates=(richDemo||commercialDemo||premiumDemo)&&!existing?demoDates(Date.now(),restaurantDemo?28:premiumDemo?14:7):null;let simulatedNow=dates?.[0]??null;
  lab=prepareUnified(dir,{now:()=>simulatedNow??Date.now()});server.removeListener('request',starting);createUnifiedServer(lab,{workspace:true,beta:true,customerScope:()=>customerScope,demoLogin:demoLogin&&!clean&&!existingOnly,server});
  const base='http://127.0.0.1:'+server.address().port;
  if(!existing){
   const {creds,tokens}=await setupOps(base,lab.operatorToken,v=>writeLocal(dir,'OPS_DEMO_LOCAL.json',v),{expandedBeta:true,richDemo:!!dates,commercialDemo:commercialDemo||premiumDemo,premiumDemo,liveDemo,restaurantDemo,clean});
   try{
    const post=async(path,body)=>{const r=await fetch(base+'/api/v1/'+path,{method:'POST',headers:{Authorization:'Bearer '+tokens.owner,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error'});if(!r.ok)throw Error('BETA_SETUP_HTTP_'+r.status);return r.json();};
    if(!clean){const manager={username:'ops-manager',password:'Tavora!'+randomBytes(18).toString('hex')+'9'};
    creds.status='SETUP_IN_PROGRESS';creds.actors.MGR=manager;writeLocal(dir,'OPS_DEMO_LOCAL.json',creds);
    await post('merchant/'+creds.tenantId+'/users/'+creds.outletId,{...manager,name:'Manager Demo',role:'MGR'});
    }
    await post('shifts/'+creds.tenantId+'/enable',{commandId:randomUUID()});
    await post('finance/'+creds.tenantId+'/enable-handover',{commandId:randomUUID()});
    creds.status='READY';writeLocal(dir,'OPS_DEMO_LOCAL.json',creds);
    if(restaurantDemo){const r=await fetch(base+'/api/v1/operator/renew',{method:'POST',headers:{Authorization:'Bearer '+lab.operatorToken,'Content-Type':'application/json'},body:JSON.stringify({commandId:randomUUID(),tenantId:creds.tenantId,expectedVersion:1,plan:'RESTAURANT',reference:'SIM-EA28-'+randomUUID().toUpperCase()}),signal:AbortSignal.timeout(10000),redirect:'error'});if(!r.ok)throw Error('RESTAURANT_DEMO_RENEW_'+r.status);await r.json();}
    if(dates){const history=await seedRichHistory(base,creds,dates,v=>{simulatedNow=v;},{premiumDemo,restaurantDemo});simulatedNow=null;writeLocal(dir,'RICH_DEMO_HISTORY.json',{scope:'SYNTHETIC_ONLY',...history});}
    if(commercialDemo||premiumDemo){const extra=await seedCommercialHistory(base,creds,{expectedSales:restaurantDemo?136:premiumDemo?68:34});writeLocal(dir,'COMMERCIAL_DEMO_HISTORY.json',{scope:'SYNTHETIC_ONLY',...extra});}
    if(clean)writeLocal(dir,'OFFLINE_MOBILE_LOCAL.json',{status:'NOT_CONFIGURED',tenantId:creds.tenantId,outletId:creds.outletId});else await setupOfflineMobile(base,creds,v=>writeLocal(dir,'OFFLINE_MOBILE_LOCAL.json',v));
    if(liveDemo)writeLocal(dir,'LIVE_DEMO_STATE.json',await seedLiveService(base,creds));
   }finally{for(const token of Object.values(tokens))await fetch(base+'/api/v1/identity/'+creds.tenantId+'/logout',{method:'POST',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(3000)}).catch(()=>{});}
   writeLocal(dir,marker,{status:'READY',scope:'SYNTHETIC_ONLY',...(clean?{profile:'CLEAN'}:{})});
  }
  let ops=load(dir,'OPS_DEMO_LOCAL.json');const offline=load(dir,'OFFLINE_MOBILE_LOCAL.json');
  if(ops.status!=='READY'||offline.status!==(clean?'NOT_CONFIGURED':'READY')||ops.tenantId!==offline.tenantId||ops.outletId!==offline.outletId)throw Error('BETA_CREDENTIAL_SCOPE_MISMATCH');
  if(clean&&customerOrders)ops=await provisionCleanCustomer(lab,ops,v=>writeLocal(dir,'OPS_DEMO_LOCAL.json',v));
  customerScope=clean?{...ops,cleanCustomer:true,actors:{...ops.actors,WAIT:undefined}}:ops;
  const lanScope=clean?cleanCustomerScope(ops):ops;
  let lanBase;if(customerLan){lan=createCustomerLan(lab,()=>lanScope,customerLan);lanBase=await lan.listen();}
  return {base,close,lab,lanBase,lanAccessCode:lan?.accessCode};
 }catch(e){await close();throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const args=process.argv.slice(2);const lanHost=process.env.TAVORA_CUSTOMER_LAN_IP;const customerLan=lanHost?{host:lanHost,port:4311}:null;if(customerLan&&!(args.length===1&&args[0]==='--restaurant-demo'))throw Error('LAN_REQUIRES_RESTAURANT_DEMO');const restaurantDemo=args.length===1&&args[0]==='--restaurant-demo',liveDemo=restaurantDemo||args.length===1&&args[0]==='--live-demo',premiumDemo=liveDemo||args.length===1&&args[0]==='--premium-demo',commercialDemo=args.length===1&&args[0]==='--commercial-demo',richDemo=args.length===1&&args[0]==='--rich-demo';if(!premiumDemo&&!commercialDemo&&!richDemo&&args.length&&!(args.length===2&&args[0]==='--existing-data'&&args[1].trim()))throw Error('Usage: beta-local.mjs [--restaurant-demo | --live-demo | --premium-demo | --rich-demo | --commercial-demo | --existing-data DIRECTORY]');const dir=restaurantDemo?fileURLToPath(new URL('../demo-data/beta-restaurant-demo/',import.meta.url)):liveDemo?fileURLToPath(new URL('../demo-data/beta-live-demo/',import.meta.url)):premiumDemo?fileURLToPath(new URL('../demo-data/beta-premium-demo/',import.meta.url)):commercialDemo?fileURLToPath(new URL('../demo-data/beta-commercial-demo/',import.meta.url)):richDemo?fileURLToPath(new URL('../demo-data/beta-rich-demo/',import.meta.url)):args.length?resolve(args[1]):fileURLToPath(new URL('../demo-data/beta-local/',import.meta.url));const runtime=await startBeta(dir,{existingOnly:args.length>0&&!richDemo&&!commercialDemo&&!premiumDemo,richDemo,commercialDemo,premiumDemo,liveDemo,restaurantDemo,demoLogin:process.env.TAVORA_BETA_QUICK_LOGIN==='1',customerLan});console.log('TAVORA Beta Preview (synthetic only): '+runtime.base+'/beta');console.log('Data directory: '+dir);console.log('Local credentials: OPS_DEMO_LOCAL.json and OFFLINE_MOBILE_LOCAL.json inside that directory. Never share them.');console.log('Staff server stays loopback-only. Ctrl+C to stop.');if(runtime.lanBase){console.log('Customer LAN: '+runtime.lanBase+'/customer');console.log('Customer access code: '+runtime.lanAccessCode);console.log('Trusted private network only; HTTP is not encrypted. Synthetic data only. Never expose to internet.');}for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await runtime.close();process.exit(0);});}
 catch(e){console.error('Beta startup blocked:',String(e.code??e.message).split('\n')[0]);process.exitCode=1;}
}
