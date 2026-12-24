"""Actual synthetic backend via HTTP bridge, injected browser assets; not direct-network QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, uuid, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea112/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea112-receipt-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,premiumDemo:true,liveDemo:true,restaurantDemo:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:'),'QA server startup failed'
  fail_path=[None];c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text()); calls=[]
  def bridge(path,method,headers,data):
   if fail_path[0] == path and method=='GET':return {'status':503,'body':'{"code":"UNAVAILABLE"}'}
   headers={k:v for k,v in headers.items() if k.lower() in ('authorization','content-type')}
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data.encode() if data is not None else None),timeout=12)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();r.close();calls.append((path,status));return {'status':status,'body':body}
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=browser.new_page(viewport={'width':1440,'height':960});p.set_default_timeout(7000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.expose_function('__http',bridge)
   p.route('http://tavora.test/customer-assets/images/**',lambda route: route.fulfill(status=200,body=urllib.request.urlopen(base+route.request.url.split('tavora.test',1)[1],timeout=5).read(),content_type='image/webp' if route.request.url.endswith('.webp') else 'image/svg+xml'))
   p.route('http://tavora.test/customer-api/logo',lambda route: route.fulfill(status=200,body=urllib.request.urlopen(base+'/customer-api/logo',timeout=5).read(),content_type='image/webp'))
   def login(role):
    a=c['actors'][role];r=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**a}));assert r['status']==200;return {'tenantId':c['tenantId'],'outletId':c['outletId'],'token':json.loads(r['body'])['token'],**({'deviceId':a['deviceId']} if 'deviceId' in a else {})}
   owner=login('owner');p.evaluate("window.__store={};window.__durable={}")
   def load(path,session):
    area='owner' if path.startswith('/owner') else 'ops';A=ROOT/f'apps/{area}-lab';css=(A/'style.css').read_text();css=((ROOT/'apps/owner-lab/style.css').read_text()+css) if area=='ops' else css
    source=(A/'app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/"+area+"'+p)","window.__nav='/"+area+"'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
    p.set_content('<base href="http://tavora.test/"><style>'+css+'</style><div id="app"></div>',wait_until='domcontentloaded');p.evaluate('''([path,area,session])=>{window.__path=path;window.__nav=null;window.__uuid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};window.__store[area==='owner'?'tavora.owner.lab.v1':'tavora.ops.session.v1']=JSON.stringify(session);Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};document.onclick=e=>{const a=e.target.closest('a[href^="/owner"],a[href^="/ops"]');if(a){e.preventDefault();window.__nav=a.getAttribute('href')}}}''',[path,area,session]);p.add_script_tag(content='(()=>{'+source+'})()')
   def nav(session):p.wait_for_function('window.__nav!==null');load(p.evaluate('window.__nav'),session)
   load('/owner/outlet',owner);p.get_by_role('heading',name='Standar salinan struk outlet').wait_for();p.get_by_label('Nama cetak outlet').fill('Kedai Nusantara');p.get_by_label('Pesan penutup (isi - untuk kosong)').fill('Terima kasih!');p.get_by_label('Lebar kertas').select_option('58');p.get_by_role('button',name='Simpan standar struk').click();nav(owner);p.get_by_role('heading',name='Standar salinan struk outlet').wait_for();assert p.get_by_label('Nama cetak outlet').input_value()=='Kedai Nusantara';p.screenshot(path=str(OUT/'receipt_defaults.png'),full_page=True);print('PASS owner sets persistent defaults',flush=True)
   cash=login('CASH');auth={'Authorization':'Bearer '+cash['token']};receipt_path='/api/v1/shared/'+c['tenantId']+'/receipts';receipts=json.loads(bridge(receipt_path,'GET',auth,None)['body'])['receipts'];assert receipts
   rid=receipts[0]['orderId'];path='/ops/receipts/'+rid;before=json.loads(bridge(receipt_path+'/'+rid,'GET',auth,None)['body']);load(path,cash);paper=p.get_by_role('article',name='Salinan struk');paper.wait_for();assert paper.get_by_role('heading',name='Kedai Nusantara').is_visible();assert 'paper-58' in paper.get_attribute('class');assert paper.get_by_text('Terima kasih!').is_visible();p.get_by_label('Nama cetak lokal').fill('Local Override');p.get_by_role('button',name='Simpan preferensi cetak').click();p.get_by_text('Preferensi tersimpan untuk akun dan perangkat ini.').wait_for();load(path,cash);paper.wait_for();assert paper.get_by_role('heading',name='Local Override').is_visible();p.get_by_role('button',name='Reset preferensi').click();assert paper.get_by_role('heading',name='Kedai Nusantara').is_visible();assert json.loads(bridge(receipt_path+'/'+rid,'GET',auth,None)['body'])==before;p.screenshot(path=str(OUT/'receipt_cashier.png'),full_page=True);print('PASS cashier defaults, local override, reset and immutable receipt',flush=True)
   assert not errors,errors
   browser.close()
 finally:
  server.terminate();server.wait(timeout=10)
