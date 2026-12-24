// Synthetic history, generated only while provisioning a NEW isolated rich demo.
// All transactions use existing authenticated HTTP commands. No raw ledger writes.
import {randomUUID} from 'node:crypto';
const DAY=86400000, JAKARTA=7*3600000;
export function demoDates(now,count=7){const midnight=Math.floor((now+JAKARTA)/DAY)*DAY-JAKARTA;return Array.from({length:count},(_,i)=>i===count-1?now:midnight-(count-1-i)*DAY+12*3600000);}
export async function seedRichHistory(base,creds,dates,setClock,{premiumDemo=false,restaurantDemo=false}={}){
 const {tenantId:t,outletId}=creds;let tokens={};let sales=0,total=0;
 async function req(path,body,token){const r=await fetch(base+'/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});const data=await r.json();if(!r.ok)throw Error('RICH_DEMO_'+r.status+'_'+(data.code??'UNKNOWN')+'_'+path.split('/')[0]);return data;}
 const call=(mod,op,role,body)=>req(`${mod}/${t}/${op}`,body,tokens[role]);const cmd=(mod,op,role,body)=>call(mod,op,role,{commandId:randomUUID(),...body});
 const logout=async()=>{for(const token of Object.values(tokens))await req(`identity/${t}/logout`,{},token).catch(()=>{});tokens={};};
 try{for(let day=0;day<dates.length;day++){
  setClock(dates[day]);for(const role of ['owner','MGR','CASH','WAIT','KIT'])tokens[role]=(await req(`identity/${t}/login`,{outletId,...creds.actors[role]})).token;
  const shift=await cmd('shifts','open','CASH',{opening:100000});let gross=0;
  for(let j=0;j<[4,5,3,6,4,7,5][day%7];j++){
   const tableId=['t1','t2','t3'][j%3],guests=1+j%2,id=randomUUID();const foods=restaurantDemo?['rice','noodles','omelette','satay','geprek','chickenrice','eggnoodles']:premiumDemo?['rice','noodles','omelette','satay','geprek']:['rice','noodles','omelette'],drinks=restaurantDemo?['tea','orange','mineral','coffee','blackcoffee']:premiumDemo?['tea','orange','mineral','coffee']:['tea','orange','mineral'];const food=foods[(day+j)%foods.length],drink=drinks[(day+2*j)%drinks.length];
   const lines=[{itemId:food,qty:guests,variantId:null,optionIds:food==='rice'&&j%2===1?['egg']:[]},{itemId:drink,qty:guests,variantId:null,optionIds:[]},...(premiumDemo&&j%3===0?[{itemId:restaurantDemo&&day%2===1?'milkybanana':'banana',qty:1,variantId:null,optionIds:[]}]:[])];
   await call('waiter','requests','WAIT',{id,tableId,guests,catalogVersion:1,lines});const order=await cmd('shared','accept','CASH',{requestId:id,epoch:1});
   const tickets=(await call('kitchen','tickets','KIT')).tickets.filter(x=>x.orderId===order.id);if(!tickets.length)throw Error('RICH_DEMO_TICKETS_MISSING');
   for(const ticket of tickets){let version=ticket.version;for(const status of ['PREPARING','READY','SERVED'])await cmd('kitchen','transition',status==='SERVED'?'WAIT':'KIT',{ticketId:ticket.id,version:version++,epoch:1,status});}
   const paid=await cmd('shared','settle','CASH',{orderId:order.id,version:order.version,epoch:1,received:premiumDemo?300000:200000});gross+=paid.amount;sales++;
  }
  const current=(await call('shifts','list','CASH')).shifts.find(x=>x.id===shift.id);if(current.expected!==100000+gross)throw Error('RICH_DEMO_DRAWER_MISMATCH');
  const closed=await cmd('shifts','close','CASH',{shiftId:shift.id,version:current.version,counted:current.expected,reason:''});const h=await cmd('finance','request-handover','owner',{shiftId:closed.id,amount:gross,expectedPaid:0,reason:'Synthetic daily count'});await cmd('finance','approve-handover','MGR',{requestId:h.id,reason:'Synthetic independent check'});total+=gross;await logout();
 }
 return {days:dates.length,sales,total};}finally{await logout();}
}
