import http from 'node:http';
import {make} from '../../packages/poc-core/node.js';
import {DomainError,fixture} from '../../packages/poc-core/core.js';
const roles={'terminal-demo':'demo-terminal-only','hub-demo':'demo-hub-only'};
export async function start({path,mode='HUB',port=0,host='127.0.0.1',faults=false}={}){
 const engine=await make(path,mode==='HUB'?'hub-demo':'cloud-demo',mode,['terminal-demo','hub-demo']);
 let loseAck=false;
 const server=http.createServer(async(req,res)=>{const reply=(status,data)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};try{if(req.method==='GET'&&req.url==='/health')return reply(200,{mode});let text='';for await(const chunk of req){text+=chunk;if(text.length>120000)return reply(413,{code:'BODY_TOO_LARGE'});}let body;try{body=JSON.parse(text||'{}');}catch{return reply(400,{code:'INVALID_JSON'});}
 if(req.method!=='POST')return reply(404,{code:'NOT_FOUND'});
 if(req.url==='/sync/push'&&mode==='CLOUD'){let stream;try{stream=JSON.parse(body.body).stream;}catch{return reply(400,{code:'INVALID_EVENT'});}if(!Object.hasOwn(roles,stream)||req.headers.authorization!==`Bearer ${roles[stream]}`)return reply(403,{code:'FORBIDDEN'});const result=await engine.accept(body);if(loseAck){loseAck=false;req.socket.destroy();return;}return reply(200,result);}
 if(req.headers.authorization!=='Bearer demo-hub-only')return reply(403,{code:'FORBIDDEN'});
 if(req.url==='/orders'&&mode==='HUB')return reply(200,await engine.create({orderId:body.orderId,kind:'SHARED',lines:fixture}));
 if(req.url==='/pay'&&mode==='HUB')return reply(200,await engine.pay(body));
 if(req.url==='/stats')return reply(200,await engine.stats());
 return reply(404,{code:'NOT_FOUND'});
 }catch(e){reply(e instanceof DomainError?409:500,{code:e.code??'INTERNAL_ERROR'});}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});return {engine,url:`http://${host}:${server.address().port}`,dropNextAck(){if(faults)loseAck=true;},close:async()=>{await new Promise(r=>server.close(r));engine.db.close();}};
}
export async function post(url,route,body,token='demo-hub-only'){const r=await fetch(url+route,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${token}`},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});const data=await r.json();if(!r.ok)throw new DomainError(data.code??'HTTP_ERROR');return data;}
// CLI lives in run.mjs.
