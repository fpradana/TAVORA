// Explicit opt-in, loopback-only synthetic login. No passwords or device secrets leave the server.
const roles={owner:'OWN',MGR:'MGR',BUY:'BUY',INV:'INV',CASH:'CASH',WAIT:'WAIT',KIT:'KIT'};
export function demoLoginHandler(lab,getScope,enabled){
 let running=false;
 return async(req,res)=>{
 if(!['/beta-api/demo-login','/beta-api/demo-roles'].includes(req.url))return false;
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(data));return true;};
 if(!enabled)return send(404,{code:'DEMO_LOGIN_DISABLED'});
 const scope=getScope();if(!scope||scope.status!=='READY')return send(503,{code:'BETA_STARTING'});
 if(req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,{code:'DEMO_LOCAL_ONLY'});
 if(req.url==='/beta-api/demo-roles'&&req.method==='GET')return send(200,{enabled:true,roles:Object.keys(roles).filter(k=>Object.hasOwn(scope.actors,k))});
 if(req.url!=='/beta-api/demo-login'||req.method!=='POST')return send(405,{code:'METHOD_NOT_ALLOWED'});
 // Browser requests need both exact origin and a non-simple custom header. No CORS.
 if(req.headers.origin!==`http://${req.headers.host}`||req.headers['sec-fetch-site']!=='same-origin'||req.headers['x-tavora-demo']!=='synthetic-only')return send(403,{code:'DEMO_LOCAL_ONLY'});
 if(req.headers['content-type']!=='application/json')return send(415,{code:'INVALID_CONTENT_TYPE'});
 if(running)return send(429,{code:'DEMO_LOGIN_BUSY'});
 running=true;let token;
 try{
 let raw='';for await(const c of req){raw+=c.toString();if(raw.length>512)return send(413,{code:'BODY_TOO_LARGE'});}
 let input;try{input=JSON.parse(raw);}catch{return send(400,{code:'INVALID_DEMO_ROLE'});}
 const k=input?.role;if(!input||Object.keys(input).length!==1||!Object.hasOwn(roles,k)||!Object.hasOwn(scope.actors,k))return send(400,{code:'INVALID_DEMO_ROLE'});
 const actor=scope.actors[k];const result=await lab.auth.login(scope.tenantId,{outletId:scope.outletId,...actor});token=result.token;
 const me=await lab.auth.me(scope.tenantId,token);
 if(me.role!==roles[k]||me.outletId!==scope.outletId||me.tenantId!==scope.tenantId||(me.deviceId??null)!==(actor.deviceId??null))throw Error('ROLE_MISMATCH');
 return send(200,{token,tenantId:scope.tenantId,outletId:scope.outletId,...(actor.deviceId?{deviceId:actor.deviceId}:{})});
 }catch{if(token)await lab.auth.logout(scope.tenantId,token).catch(()=>{});return send(403,{code:'DEMO_LOGIN_UNAVAILABLE'});}finally{running=false;}
 };
}
