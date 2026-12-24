import {deliverySchema,deliveryHttp} from './delivery.mjs';
import {productionSchema,productionHttp} from './production.mjs';
import {reservationSchema,reservationHttp} from './reservations.mjs';
import {imageStudioSchema,imageStudioHandler} from './image-studio.mjs';
import {refundSchema} from '../integration-lab/refunds.mjs';
import {offlineSchema,offlineHttp,guardOfflineLane} from './offline.mjs';
import {recoverySchema,recoveryHttp,guardRecovery} from './recovery.mjs';
import {handoverSchema} from '../integration-lab/handover.mjs';
import {adminSchema,adminHttp} from './admin.mjs';
import {shiftSchema} from '../integration-lab/shifts.mjs';
// One SQLite authority for SaaS identity + shared restaurant workflows. Synthetic only.
import {createServer} from 'node:http';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {deflateSync} from 'node:zlib';
import {AuthService,AuthError} from '../../packages/auth-core/index.js';
import {CatalogService,schema as catalogSchema} from '../../packages/catalog-core/service.js';
import {prepareSaaS,createSaaSServer} from '../saas-lab/server.mjs';
import {SaaSService} from '../saas-lab/service.mjs';
import {createLabServer} from '../integration-lab/server.mjs';
import {waiterSchema} from '../integration-lab/waiter.mjs';
import {sharedSchema} from '../integration-lab/shared.mjs';
import {kitchenSchema} from '../integration-lab/kitchen.mjs';
import {printSchema} from '../integration-lab/print-queue.mjs';
import {inventorySchema} from '../integration-lab/inventory.mjs';
import {financeSchema} from '../integration-lab/finance.mjs';
import {growthSchema} from '../integration-lab/growth.mjs';
import {promotionSchema} from '../integration-lab/promotion.mjs';
import {customerHandler} from './customer-web.mjs';
import {demoLoginHandler} from './demo-login.mjs';
import {betaWeb} from './beta-web.mjs';
import {opsWeb} from '../ops-lab/web.mjs';
import {ownerWeb} from '../owner-lab/web.mjs';
import {paymentSchema} from '../integration-lab/payment-state.mjs';
const profiles=['lab_inventory_enabled','lab_inventory_strict','lab_finance_enabled','lab_finance_completion','lab_growth_enabled','lab_promotion_enabled'];
class UnifiedPolicy extends SaaSService {
 async guardCommand(q,s,n,id){await guardOfflineLane(q,s);return guardRecovery(q,s,n,id);}
 async activate(q,t,o){for(const table of profiles)await q.run(`INSERT INTO ${table} VALUES(?,?)`,t,o);}
 async afterProvision(q,input,result){await super.afterProvision(q,input,result);await this.activate(q,result.tenantId,result.outletId);}
 async afterOutlet(q,t,o){await this.activate(q,t,o);}
 // Admission only: never block replay, cancellation or completion of existing orders.
 async admitWaiter(q,t){const row=await this.subscription(q,t);const state=this.view(row,await this.usage(q,t));if(!state.entitlements.includes('TABLE'))throw new AuthError('NEW_WAITER_REQUEST_RESTRICTED',403);}
}
export function prepareUnified(dir,{now=Date.now}={}){
 const file=join(dir,'control.sqlite');const existing=existsSync(file);
 if(existing){const check=new DatabaseSync(file,{readOnly:true});try{const marker=check.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='unified_profile'").get();if(!marker||![10,11].includes(check.prepare("SELECT version FROM unified_profile WHERE singleton=1").get()?.version))throw Error('UNIFIED_PROFILE_MISMATCH');}finally{check.close();}}
 const lab=prepareSaaS(dir,{now,allowUnified:true});try{
 if(!existing){lab.db.raw.exec('BEGIN IMMEDIATE');try{lab.db.raw.exec(catalogSchema+waiterSchema+sharedSchema+kitchenSchema+printSchema+inventorySchema+financeSchema+growthSchema+promotionSchema+paymentSchema+shiftSchema+handoverSchema+recoverySchema+offlineSchema+"CREATE TABLE unified_profile(singleton INTEGER PRIMARY KEY CHECK(singleton=1),version INTEGER NOT NULL); INSERT INTO unified_profile VALUES(1,10);");lab.db.raw.exec('COMMIT');}catch(e){lab.db.raw.exec('ROLLBACK');throw e;}}
 // Refuse a legacy control-plane database rather than silently enabling existing merchants.
 for(const table of profiles){const missing=lab.db.raw.prepare(`SELECT COUNT(*) AS n FROM outlets o WHERE NOT EXISTS (SELECT 1 FROM ${table} f WHERE f.tenant_id=o.tenant_id AND f.outlet_id=o.id)`).get().n;if(missing)throw Error('UNIFIED_PROFILE_MISMATCH');}
 lab.db.raw.exec('BEGIN IMMEDIATE');try{lab.db.raw.exec(adminSchema+refundSchema+reservationSchema+productionSchema+deliverySchema);lab.db.raw.exec('COMMIT');}catch(e){lab.db.raw.exec('ROLLBACK');throw e;}
 const service=new UnifiedPolicy(lab.db,lab.operatorToken,{now});const auth=new AuthService(lab.db,{now,provisioningPolicy:service});
 return {...lab,service,auth,catalogService:new CatalogService(auth,{dedicatedCharges:true}),seed:{tenantId:null,kitchen:true,inventory:true,inventoryCompletion:true,finance:true,financeCompletion:true,growth:true,promotion:true,shifts:true}};
 }catch(e){lab.db.close();throw e;}
}
function makeFavicon(){const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;}return (c^0xffffffff)>>>0;};const chunk=(t,d)=>{const type=Buffer.from(t,'ascii'),len=Buffer.alloc(4),sum=Buffer.alloc(4);len.writeUInt32BE(d.length);sum.writeUInt32BE(crc(Buffer.concat([type,d])));return Buffer.concat([len,type,d,sum]);};const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(16,0);ihdr.writeUInt32BE(16,4);ihdr[8]=8;ihdr[9]=6;const raw=Buffer.alloc(16*(1+16*4));for(let y=0;y<16;y++){const row=y*65;for(let x=0;x<16;x++){const i=row+1+x*4;raw[i]=0x1d;raw[i+1]=0x34;raw[i+2]=0x2b;raw[i+3]=0xff;}}const png=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);const ico=Buffer.alloc(22);ico.writeUInt16LE(1,2);ico.writeUInt16LE(1,4);ico[6]=16;ico[7]=16;ico.writeUInt16LE(1,10);ico.writeUInt16LE(32,12);ico.writeUInt32LE(png.length,14);ico.writeUInt32LE(22,18);return Buffer.concat([ico,png]);}
const favicon=makeFavicon();
export function createUnifiedServer(lab,{workspace=false,beta=false,customerScope=()=>null,demoLogin=false,server=createServer()}={}){
 // Reuse request handlers, not proxy sockets or separate databases. No single-tenant web bootstrap or payment webhook.
 const customer=customerHandler(lab,customerScope);
 if(workspace&&beta)lab.db.raw.exec(imageStudioSchema);
 const imageStudio=imageStudioHandler(lab,customerScope);
 const quickLogin=demoLoginHandler(lab,customerScope,demoLogin);
 const control=createSaaSServer(lab).listeners('request')[0];
 const operations=createLabServer(lab,{sharedMode:true}).listeners('request')[0];
 server.on('request',async(req,res)=>{
 const respond=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
 if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host??'')||(req.headers.origin&&(!workspace||req.headers.origin!==`http://${req.headers.host}`)))return respond(403,{code:'UNIFIED_LOCAL_ONLY'});
 if(workspace&&beta&&await quickLogin(req,res))return;
 // Only the exact loopback origin is accepted, and only for workspace requests. Operator API remains CLI-only.
 if(req.headers.origin){if((req.url??'').startsWith('/api/v1/operator/'))return respond(403,{code:'UNIFIED_LOCAL_ONLY'});delete req.headers.origin;}
 if(workspace&&beta&&await imageStudio(req,res))return;
 if(workspace&&beta&&await customer(req,res))return;
 if(workspace&&beta&&betaWeb(req,res))return;
 if(workspace&&req.method==='GET'&&req.url==='/favicon.ico'){res.writeHead(200,{'Content-Type':'image/x-icon','Content-Length':favicon.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(favicon);return;}
 if(workspace&&opsWeb(req,res))return;
 if(workspace&&ownerWeb(req,res,{seed:{dynamicOwner:true,demoLogin:beta&&demoLogin,imageStudio:beta}}))return;
 const path=req.url??'';
 if(path==='/api/v1/health'&&req.method==='GET')return respond(200,{service:'tavora-unified-lab',mode:'SYNTHETIC_SQLITE_ONLY',payment:'CASH_ONLY',entitlement:'NEW_WAITER_ADMISSION_ONLY'});
 if(path.startsWith('/api/v1/operator/')&&(req.headers['sec-fetch-site']))return respond(403,{code:'OPERATOR_CLI_ONLY'});
 if(path.startsWith('/api/v1/offline/')&&await offlineHttp(req,res,lab))return;
 if(path.startsWith('/api/v1/recovery/')&&await recoveryHttp(req,res,lab))return;
 if(path.startsWith('/api/v1/delivery/')&&await deliveryHttp(req,res,lab))return;
 if(path.startsWith('/api/v1/production/')&&await productionHttp(req,res,lab))return;
 if(path.startsWith('/api/v1/reservations/')&&await reservationHttp(req,res,lab))return;
 if(path.startsWith('/api/v1/admin/')&&await adminHttp(req,res,lab))return;
 if(/^\/api\/v1\/(operator|merchant)\//.test(path))return control(req,res);
 return operations(req,res);
 });server.requestTimeout=15000;server.headersTimeout=10000;return server;
}
