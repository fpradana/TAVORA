// CLI sends signed synthetic events only to loopback. No credentials in argv or JSON.
import {readFileSync} from 'node:fs';
import {signDelivery} from '../apps/unified-lab/delivery.mjs';
import {validUUID} from '../packages/auth-core/index.js';
const [base,t,o,file]=process.argv.slice(2);
try{const u=new URL(base);const root=process.env.TAVORA_DELIVERY_SIM_SECRET??'';if(!['127.0.0.1','localhost'].includes(u.hostname)||u.protocol!=='http:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!validUUID(t)||!validUUID(o)||!file||!/^[a-f0-9]{64}$/.test(root))throw Error('USAGE: node scripts/delivery-simulator.mjs http://127.0.0.1:4310 TENANT_UUID OUTLET_UUID event.json; set TAVORA_DELIVERY_SIM_SECRET in environment');const raw=readFileSync(file);if(raw.length>16384)throw Error('BODY_TOO_LARGE');const r=await fetch(u.origin+`/api/v1/delivery/${t}/callback/${o}`,{method:'POST',headers:{'Content-Type':'application/json','X-Tavora-Delivery-Signature':signDelivery(root,t,o,raw)},body:raw,redirect:'error',signal:AbortSignal.timeout(10000)});console.log(r.status,await r.text());if(!r.ok)process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
