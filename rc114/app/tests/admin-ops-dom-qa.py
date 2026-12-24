"""Targeted operational DOM tests with fixtures, not direct E2E."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
R=Path(__file__).resolve().parents[1]; O=R/'docs/screenshots'
source=(R/'apps/ops-lab/app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/ops'+p)","window.__nav='/ops'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
css=(R/'apps/owner-lab/style.css').read_text()+(R/'apps/ops-lab/style.css').read_text(); oid='33333333-3333-4333-8333-333333333333'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page(viewport={'width':1280,'height':900});p.set_default_timeout(4000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));passed=0
 def load(path,role='CASH'):
  p.goto('about:blank');p.set_content('<style>'+css+'</style><div id="app"></div>');p.evaluate('''({path,role,oid})=>{const t='11111111-1111-4111-8111-111111111111',o='22222222-2222-4222-8222-222222222222',d='44444444-4444-4444-8444-444444444444',totals={subtotal:70000,discount:10000,net:60000,service:3000,tax:6300,total:69300};window.__path=path;window.__nav=null;window.__uuid=()=> '55555555-5555-4555-8555-555555555555';const store={'tavora.ops.session.v1':JSON.stringify({token:'fixture',tenantId:t,outletId:o,deviceId:d})},durable={};window.__durable=durable;for(const [key,obj] of [['sessionStorage',store],['localStorage',durable]])Object.defineProperty(window,key,{configurable:true,value:{getItem:k=>obj[k]??null,setItem:(k,v)=>obj[k]=v,removeItem:k=>delete obj[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async url=>{const data=url.endsWith('/me')?{tenantId:t,outletId:o,deviceId:d,userId:'fixture-user',role,name:'Demo',capabilities:['pos']}:url.endsWith('/receipts')?{receipts:[{orderId:oid,tableName:'Meja 01',amount:69300,received:100000,change:30700,totals}],truncated:false}:url.endsWith('/orders')?{authority:{state:'ACTIVE',epoch:1},orders:[{id:oid,tableName:'Meja 01',version:1,totals,lines:[{name:'Nasi Goreng',qty:2,price:35000}]}]}:url.endsWith('/tickets')?{tickets:[{orderId:oid,status:'QUEUED'}],truncated:false}:{};return {ok:true,status:200,json:async()=>data}};}''',{'path':path,'role':role,'oid':oid});p.add_script_tag(content='(()=>{'+source+'})()');p.locator('h1').wait_for();p.wait_for_function("!document.querySelector('main > [role=status]')")
 def check(name,f):
  global passed
  f();passed+=1;print('PASS',name,flush=True)
 def receipt():
  load('/ops/receipts/'+oid);assert p.locator('h1').inner_text()=='Detail struk';assert '30.700' in p.locator('#main').inner_text();assert '69.300' in p.locator('#main').inner_text();p.screenshot(path=str(O/'31_ops_receipt_detail.png'),full_page=True)
 check('receipt detail renders net/tax/change, fixture',receipt)
 def denied():
  load('/ops/cashier/'+oid+'/void');assert p.locator('h1').inner_text()=='Halaman tidak tersedia'
 check('cashier cannot access void action',denied)
 def sup():
  load('/ops/cashier/'+oid+'/void','SUP');assert p.locator('h1').inner_text()=='Batalkan tagihan';p.get_by_role('button',name='Batalkan tagihan').click();assert p.locator('#f-reason-error').inner_text();p.locator('#f-reason').fill('Customer cancelled');p.screenshot(path=str(O/'32_ops_supervisor_void.png'),full_page=True);p.get_by_role('button',name='Batalkan tagihan').click();p.wait_for_function("window.__nav==='/ops/recovery'");rec=json.loads(next(iter(p.evaluate('window.__durable').values())));assert rec['action']=='void' and rec['body']['reason']=='Customer cancelled' and rec['body']['version']==1 and rec['body']['epoch']==1
 check('supervisor void validates reason and persists exact scoped command',sup)
 assert not errors,errors; b.close();print('SUMMARY',passed,0)
