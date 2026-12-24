// Additional synthetic transactions, only for a fresh commercial-demo directory.
import {randomUUID} from 'node:crypto';
export async function seedCommercialHistory(base,creds,{expectedSales=34}={}){
 const {tenantId:t,outletId}=creds,tokens={};
 async function req(path,body,token){const r=await fetch(base+'/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});const data=await r.json();if(!r.ok)throw Error('COMMERCIAL_DEMO_'+r.status+'_'+(data.code??'UNKNOWN')+'_'+path.split('/')[0]);return data;}
 const call=(mod,op,role,body)=>req(`${mod}/${t}/${op}`,body,tokens[role]);const cmd=(mod,op,role,body)=>call(mod,op,role,{commandId:randomUUID(),...body});
 try{
 for(const role of ['owner','MGR','BUY','INV'])tokens[role]=(await req(`identity/${t}/login`,{outletId,...creds.actors[role]})).token;
 const settled=(await call('finance','settlements','owner')).settlements;
 if(settled.length!==expectedSales||!settled.every(x=>x.shiftResolved))throw Error('COMMERCIAL_DEMO_INVALID_BASE');
 const refund=await cmd('finance','request-refund','owner',{orderId:settled[0].order_id,amount:10000,expectedRefunded:0,reason:'Simulasi koreksi pelayanan pelanggan'});
 await cmd('finance','approve-refund','MGR',{refundId:refund.id,reason:'Simulasi verifikasi pengembalian kas'});
 for(const [amount,category,reason] of [[85000,'SUPPLIES','Simulasi perlengkapan kebersihan'],[125000,'UTILITIES','Simulasi biaya utilitas']]){const e=await cmd('finance','expense','owner',{amount,category,reason});await cmd('finance','approve-expense','MGR',{expenseId:e.id,reason:'Simulasi verifikasi bukti pembayaran'});}
 await cmd('finance','expense','owner',{amount:45000,category:'OTHER',reason:'Simulasi pengeluaran menunggu persetujuan'});
 const po=await cmd('inventory','purchase','BUY',{supplierId:'supplier-demo',lines:[{ingredientId:'rice',unit:'kg',qty:5,unitCost:20000},{ingredientId:'egg',unit:'each',qty:30,unitCost:2000}]});await cmd('inventory','approve','owner',{orderId:po.id,version:1,reason:'Simulasi restock terverifikasi'});await cmd('inventory','receive','INV',{orderId:po.id,version:2,lines:[{ingredientId:'rice',qty:5},{ingredientId:'egg',qty:30}]});
 await cmd('inventory','purchase','BUY',{supplierId:'supplier-demo',lines:[{ingredientId:'orange',unit:'l',qty:3,unitCost:20000}]});
 for(let i=0;i<5;i++)await cmd('growth','enroll','owner',{consent:true});
 return {refunds:1,refundAmount:10000,paidExpenses:2,expenseAmount:210000,pendingExpenses:1,additionalPurchaseOrders:2,members:5};
 }finally{for(const token of Object.values(tokens))await req(`identity/${t}/logout`,{},token).catch(()=>{});}
}
