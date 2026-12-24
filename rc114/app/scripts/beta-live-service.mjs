// Fresh isolated synthetic demo only. Use actual commands, not database writes.
import {randomUUID} from 'node:crypto';
export async function seedLiveService(base,creds){
 const {tenantId:t,outletId}=creds,tokens={};
 async function req(path,body,token){const r=await fetch(base+'/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});const d=await r.json();if(!r.ok)throw Error('LIVE_DEMO_'+r.status+'_'+d.code+'_'+path.split('/')[0]);return d;}
 const call=(mod,op,role,body)=>req(`${mod}/${t}/${op}`,body,tokens[role]);const cmd=(mod,op,role,body)=>call(mod,op,role,{commandId:randomUUID(),...body});
 try{
 for(const role of ['CASH','WAIT','KIT'])tokens[role]=(await req(`identity/${t}/login`,{outletId,...creds.actors[role]})).token;
 const catalog=await call('catalog','outlets/'+outletId,'CASH');
 const shift=await cmd('shifts','open','CASH',{opening:100000});
 const stages=[['t1','rice','tea','QUEUED'],['t2','geprek','coffee','PREPARING'],['t3','satay','orange','SERVED'],['t4','noodles','mineral','READY'],['t5','banana','tea','REQUESTED']];
 for(const [tableId,food,drink,target] of stages){const id=randomUUID();await call('waiter','requests','WAIT',{id,tableId,guests:2,catalogVersion:catalog.version,lines:[{itemId:food,qty:2,variantId:null,optionIds:[]},{itemId:drink,qty:2,variantId:null,optionIds:[]}]});if(target==='REQUESTED')continue;
 const order=await cmd('shared','accept','CASH',{requestId:id,epoch:1});const tickets=(await call('kitchen','tickets','KIT')).tickets.filter(x=>x.orderId===order.id);if(!tickets.length)throw Error('LIVE_DEMO_TICKETS_MISSING');
 const transitions=['PREPARING','READY','SERVED'].slice(0,['QUEUED','PREPARING','READY','SERVED'].indexOf(target));for(const ticket of tickets){let version=ticket.version;for(const status of transitions)await cmd('kitchen','transition',status==='SERVED'?'WAIT':'KIT',{ticketId:ticket.id,version:version++,epoch:1,status});}}
 return {shiftId:shift.id,openOrders:4,pendingRequests:1,availableTables:1,scope:'SYNTHETIC_ONLY'};
 }finally{for(const token of Object.values(tokens))await req(`identity/${t}/logout`,{},token).catch(()=>{});}
}
