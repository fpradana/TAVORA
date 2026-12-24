import {readFileSync} from 'node:fs';
const assets = Object.fromEntries([['/owner-assets/app.js','app.js','text/javascript'],['/owner-assets/invoice-worklist.mjs','invoice-worklist.mjs','text/javascript'],['/owner-assets/health-report.mjs','health-report.mjs','text/javascript'],['/owner-assets/style.css','style.css','text/css'],['shell','index.html','text/html']].map(([path,file,type])=>[path,{data:readFileSync(new URL(file,import.meta.url)),type}]));
export function ownerWeb(req,res,lab){
 if(req.method!=='GET')return false;
 const path=req.url;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
 if(path==='/owner/bootstrap'){res.writeHead(200,{...headers,'Content-Type':'application/json'});res.end(JSON.stringify(lab.seed.dynamicOwner?{mode:'UNIFIED',growth:true,promotion:true,payment:false,...(lab.seed.demoLogin?{demoLogin:true}:{}),...(lab.seed.imageStudio?{imageStudio:true}:{})}: {tenantId:lab.seed.tenantId,...(lab.seed.growth?{growth:true}:{}),...(lab.seed.promotion?{promotion:true}:{}),...(lab.seed.paymentSecret?{payment:true}:{}),outlets:[{id:lab.seed.outletId,name:'Demo Outlet'},{id:lab.seed.destinationId,name:'Demo Transfer Outlet'}]}));return true;}
 const a=assets[path]??(/^\/owner(?:\/[a-zA-Z0-9_-]{1,100}){0,3}\/?$/.test(path)?assets.shell:null);
 if(!a)return false;res.writeHead(200,{...headers,'Content-Type':a.type+'; charset=utf-8'});res.end(a.data);return true;
}
