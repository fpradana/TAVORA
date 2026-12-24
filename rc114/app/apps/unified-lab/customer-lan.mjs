// EA35: isolated, opt-in customer-only HTTP listener for trusted synthetic LANs.
// Never forward arbitrary requests to the staff/owner/operator listener.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {isIPv4} from 'node:net';
import {customerHandler} from './customer-web.mjs';
import {imageStudioHandler,userMediaKey} from './image-studio.mjs';
import {createLanStore} from './customer-lan-store.mjs';
import {publicCatalog} from '../../packages/catalog-core/index.js';
export function privateIPv4(ip){if(!isIPv4(ip))return false;const [a,b]=ip.split('.').map(Number);return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;}
const statusPath=/^\/customer-api\/orders\/customer-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const imagePath=/^\/customer-assets\/images\/([a-z0-9-]+)\.(webp|svg)$/;
const common={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const respond=(res,status,code)=>{res.writeHead(status,{...common,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({code}));};
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const joinHeaders={...common,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
function joinPage(name,tableSuffix,error=''){return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TAVORA • Akses menu</title><link rel="stylesheet" href="/customer-assets/style.css"><body style="background:#f6f3ed;color:#1d342b"><main style="max-width:440px;margin:10vh auto;padding:24px"><p class="eyebrow">MENU DIGITAL / TAVORA</p><section style="background:white;border:1px solid #deded4;border-radius:24px;padding:24px;box-shadow:0 16px 48px #233d2d12"><p style="font-size:13px;color:#53695b;margin:0 0 12px">${escapeHtml(name)}</p><h1 style="font-size:clamp(30px,7vw,44px);line-height:1.05;margin:0 0 16px">Selamat datang<span style="color:#b66b35">.</span></h1><p>Masukkan kode akses dari staf untuk membuka menu di perangkat ini.</p><form method="post" action="/join${escapeHtml(tableSuffix)}" style="display:grid;gap:12px;margin-top:24px"><label for="code">Kode akses restoran</label><input id="code" name="code" required maxlength="24" autocomplete="off" autocapitalize="none" spellcheck="false" ${error?'aria-invalid="true" aria-describedby="join-error"':''} style="box-sizing:border-box;width:100%;padding:14px;border:1px solid #a7b0a8;border-radius:10px;font:inherit;background:white">${error?`<p id="join-error" role="alert" style="margin:0;color:#9b3029;font-size:14px">${escapeHtml(error)}</p>`:''}<button type="submit" class="primary" style="padding:14px;width:100%">Buka menu</button></form></section><p style="font-size:13px;margin-top:24px;color:#60695f">Demo lokal · Bukan pembayaran asli</p></main></body></html>`;}

export function createCustomerLan(lab,getScope,{host,port=4311,accessCode=randomBytes(9).toString('base64url'),now=Date.now,allowLoopback=false}={}){
 if(!privateIPv4(host)&&!(allowLoopback&&host==='127.0.0.1'))throw Error('LAN_PRIVATE_IPV4_REQUIRED');
 if(!Number.isInteger(port)||port<0||port>65535)throw Error('LAN_INVALID_PORT');
 const limits=new Map(),requestSession=new WeakMap(),store=createLanStore(lab.db);
 const customer=customerHandler(lab,getScope,{customerOnly:true,async authorizeOrder(req,input,scope){await store.reserve(scope,requestSession.get(req),input.id,now());}}),media=imageStudioHandler(lab,getScope);
 function allowedMedia(key){const s=getScope();if(!s)return false;const r=lab.db.raw.prepare('SELECT body FROM catalog_versions WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1').get(s.tenantId,s.outletId);return !!r&&publicCatalog(JSON.parse(r.body)).items.some(i=>i.active&&i.imageKey===key);}
 const server=createServer(async(req,res)=>{try{
 const expected=host+':'+server.address().port;
 if(req.headers.host!==expected||req.headers.origin&&req.headers.origin!=='http://'+expected||req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return respond(res,403,'LAN_ORIGIN_DENIED');
 if(req.method==='POST'&&req.headers.origin!=='http://'+expected)return respond(res,403,'LAN_ORIGIN_REQUIRED');
 const raw=req.url??'',path=raw.split('?')[0];
 // Exact raw paths only: no URL normalization, escaped separators or proxy tricks.
 if(!raw.startsWith('/')||raw.startsWith('//')||path.includes('%')||path.includes('\\'))return respond(res,404,'NOT_FOUND');
 const tableParam=new URLSearchParams(raw.split('?')[1]??'').get('table');const tableSuffix=tableParam&&/^[a-zA-Z0-9_-]{1,80}$/.test(tableParam)?'?table='+encodeURIComponent(tableParam):'';
 const t=now(),ip=req.socket.remoteAddress??'';
 for(const [k,v] of limits)if(t-v.start>=60000)limits.delete(k);

 if(!limits.has(ip)&&limits.size>=256)return respond(res,429,'LAN_RATE_LIMIT');
 const rate=limits.get(ip)??{start:t,count:0,joins:0,orders:0};limits.set(ip,rate);
 if(++rate.count>240)return respond(res,429,'LAN_RATE_LIMIT');
 const scope=getScope();if(!scope||scope.status!=='READY')return respond(res,503,'BETA_STARTING');
 const token=/(?:^|;\s*)tavora_lan=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie??'')?.[1];const session=await store.find(scope,token,t);
 const renderJoin=(status,error='')=>{const outlet=lab.db.raw.prepare('SELECT name FROM outlets WHERE tenant_id=? AND id=? AND active=1').get(scope.tenantId,scope.outletId);res.writeHead(status,joinHeaders);return res.end(joinPage(outlet?.name??'Restoran',tableSuffix,error));};
 if(path==='/join'&&req.method==='GET')return renderJoin(200);
 if(path==='/join'&&req.method==='POST'){
 if(++rate.joins>5)return String(req.headers.accept??'').includes('text/html')?renderJoin(429,'Terlalu banyak percobaan. Coba lagi setelah satu menit.'):respond(res,429,'LAN_JOIN_RATE_LIMIT');
 if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']??''))return respond(res,415,'FORM_REQUIRED');
 let data='';for await(const c of req){data+=c.toString();if(data.length>256)return respond(res,413,'BODY_TOO_LARGE');}
 const a=Buffer.from(new URLSearchParams(data).get('code')??''),b=Buffer.from(accessCode);if(a.length!==b.length||!timingSafeEqual(a,b))return String(req.headers.accept??'').includes('text/html')?renderJoin(403,'Kode akses tidak sesuai. Minta kode terbaru dari staf, lalu coba lagi.'):respond(res,403,'LAN_CODE_INVALID');
 if(session){res.writeHead(303,{...common,Location:'/customer'+tableSuffix});return res.end();}
 let newToken;try{newToken=await store.create(scope,t);}catch(e){if(e.code==='LAN_SESSION_LIMIT')return respond(res,503,e.code);throw e;}
 res.writeHead(303,{...common,Location:'/customer'+tableSuffix,'Set-Cookie':`tavora_lan=${newToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});return res.end();}
 if(path==='/'&&req.method==='GET'){res.writeHead(303,{...common,Location:'/customer'+tableSuffix});return res.end();}
 const staticAsset=path==='/customer-assets/style.css';
 const orderPost=path==='/customer-api/orders'&&req.method==='POST';const orderGet=statusPath.test(path)&&req.method==='GET';const image=imagePath.exec(path);
 const allowed=req.method==='GET'&&(['/customer','/customer/','/customer-assets/app.js','/customer-assets/style.css','/customer-api/menu','/customer-api/logo','/customer-api/recovery'].includes(path)||image||orderGet)||orderPost;
 if(!allowed)return respond(res,404,'NOT_FOUND');
 if(!session&&!staticAsset){if(req.method==='GET'&&['/customer','/customer/'].includes(path)){res.writeHead(303,{...common,Location:'/join'+tableSuffix});return res.end();}return respond(res,401,'LAN_JOIN_REQUIRED');}
 if(path==='/customer-api/recovery'&&req.method==='GET'){const orders=await store.recovery(scope,session,now);res.writeHead(200,{...common,'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({orders}));}
 if(orderGet&&!await store.owns(scope,session,path.split('/').at(-1),now))return respond(res,404,'NOT_FOUND');
 if(orderPost){requestSession.set(req,session);if(++rate.orders>12)return respond(res,429,'LAN_ORDER_LIMIT');}
 if(image&&userMediaKey.test(image[1])){if(image[2]!=='webp'||!allowedMedia(image[1]))return respond(res,404,'NOT_FOUND');if(await media(req,res))return;}
 if(await customer(req,res))return;
 return respond(res,404,'NOT_FOUND');
 }catch(e){if(!res.headersSent)respond(res,e.code==='LAN_JOIN_REQUIRED'?401:503,e.code==='LAN_JOIN_REQUIRED'?'LAN_JOIN_REQUIRED':'LAN_UNAVAILABLE');else res.destroy();}});
 server.requestTimeout=15000;server.headersTimeout=10000;server.maxConnections=64;
 return {server,accessCode,async listen(){await store.init(getScope());await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.removeListener('error',reject);resolve();});});return 'http://'+host+':'+server.address().port;},async close(){limits.clear();if(server.listening)await new Promise(r=>{server.close(r);server.closeAllConnections();});}};
}
