"""Chromium injected DOM + actual HTTP backend via explicit Playwright binding.
Browser navigation/storage/fetch are simulated; HTTP requests use a local bridge; this is not direct-network E2E or native QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, time, sys, uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/screenshots_beta_prep02';OUT.mkdir(exist_ok=True)
passed=0
with tempfile.TemporaryDirectory(prefix='tavora-ops-browser-') as d:
 server=subprocess.Popen(['node',str(ROOT/'tests/ops-browser-server.mjs'),d],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  assert server.stdout.readline().strip()=='READY','QA server startup failed'
  cfg=json.loads((Path(d)/'browser-fixture.json').read_text());base=cfg['base'];c=cfg['creds'];drop={'settle':False};calls=[]
  def bridge(path,method,headers,data):
   headers={k:v for k,v in headers.items() if k.lower() in ('authorization','content-type')};data=data.encode() if data is not None else None
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data),timeout=12)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();calls.append((path,method,data,status));r.close()
   if drop['settle'] and path.endswith('/settle') and status==200:drop['settle']=False;return {'drop':True}
   return {'status':status,'body':body}
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);ctx=browser.new_context(viewport={'width':1440,'height':900});errors=[]
   css=(ROOT/'apps/owner-lab/style.css').read_text()+(ROOT/'apps/ops-lab/style.css').read_text()
   source=(ROOT/'apps/ops-lab/app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/ops'+p)","window.__nav='/ops'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
   def page():
    p=ctx.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));p.expose_function('__http',bridge);p.expose_function('__uuidPy',lambda:str(uuid.uuid4()));p.evaluate("window.__store={};window.__durable={}");return p
   def load(p,path):
    # Same tab storage persists; simulate a full document load, not real URL navigation.
    p.set_content('<style>'+css+'</style><div id="app"></div>');p.evaluate(r'''([path,id])=>{window.__path=path;window.__nav=null;window.__uuid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);if(r.drop)throw Error('SIMULATED_RESPONSE_LOSS');return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};document.onclick=e=>{const a=e.target.closest('a[href^="/ops"]');if(a){e.preventDefault();window.__nav=a.getAttribute('href')}}}  ''',[path,'']);p.add_script_tag(content='(()=>{'+source+'})()')
   def nav(p):
    p.wait_for_function('window.__nav!==null');load(p,p.evaluate('window.__nav'))
   def reload(p):load(p,p.evaluate('window.__path'))
   def check(name,fn):
    global passed
    fn();passed+=1;print('PASS',name,flush=True)
   def click(p,t):p.get_by_role('button',name=t,exact=True).click()
   def title(p,t):p.get_by_role('heading',name=t,exact=True).wait_for()
   def login(p,role,dest):
    load(p,'/ops'+dest);a=c['actors'][role];title(p,'Masuk operasional')
    for k,v in [('tenant',c['tenantId']),('outlet',c['outletId']),('username',a['username']),('password',a['password']),('device',a['deviceId']),('secret',a['deviceSecret'])]:p.locator('#f-'+k).fill(v)
    click(p,'Masuk');nav(p)
   def ack(p):nav(p);title(p,'Pemulihan operasi');p.get_by_text('Server telah mengonfirmasi operasi.',exact=True).wait_for();click(p,'Konfirmasi dan kembali');nav(p)
   w=page();cash=page();k=page()
   def logins():
    login(w,'WAIT','/waiter');title(w,'Pesanan waiter');login(cash,'CASH','/cashier');title(cash,'Kasir');login(k,'KIT','/kitchen');title(k,'Kitchen display')
   check('3 device identities with actual backend',logins)
   def validation():
    w.get_by_role('link',name='Buat pesanan').first.click();nav(w);title(w,'Buat pesanan');click(w,'Kirim ke kasir');assert w.locator('#f-table-error').inner_text();w.locator('#f-table').select_option('t1');w.locator('#f-guests').fill('3');w.locator('#f-item1').select_option('rice');click(w,'Kirim ke kasir');assert 'kapasitas' in w.locator('#f-guests-error').inner_text();w.locator('#f-guests').fill('2')
   check('required and capacity inline errors',validation)
   def storage_failure():
    w.locator('#f-qty1').fill('2');w.locator('#opt-1-egg').check();w.evaluate("()=>{window.__oldSet=localStorage.setItem;localStorage.setItem=()=>{throw Error('QUOTA_EXCEEDED')}}")
    click(w,'Kirim ke kasir');w.get_by_text('Pesanan belum dapat disimpan.',exact=False).wait_for();assert w.get_by_role('button',name='Kirim ke kasir',exact=True).is_enabled();assert w.locator('#f-qty1').input_value()=='2';assert w.locator('#opt-1-egg').is_checked();assert w.evaluate('window.__nav') is None;w.evaluate('()=>{localStorage.setItem=window.__oldSet}');assert not w.evaluate('Object.keys(window.__durable).length')
   check('storage failure preserves waiter cart and re-enables submit',storage_failure)
   def order():
    click(w,'Tambah item');w.locator('#f-item2').select_option('tea');w.screenshot(path=str(OUT/'waiter_order.png'),full_page=True);click(w,'Kirim ke kasir');ack(w);title(w,'Pesanan waiter');w.get_by_text('Menunggu kasir',exact=True).wait_for()
   check('waiter retries same cart after storage recovery',order)
   def overview():
    reload(cash);title(cash,'Kasir');assert cash.locator('.ops-stat').count()==3;assert cash.locator('.ops-stat').first.locator('strong').inner_text()=='1';assert cash.locator('main > section > h2').first.inner_text()=='Permintaan baru';assert cash.locator('[data-status=REQUESTED]').count()==2;cash.screenshot(path=str(OUT/'cashier_overview.png'),full_page=True);cash.set_viewport_size({'width':390,'height':844});assert cash.evaluate('document.documentElement.scrollWidth<=innerWidth+1');cash.screenshot(path=str(OUT/'cashier_phone.png'),full_page=True)
   check('cashier overview prioritises incoming order and fits phone',overview)
   assert not errors,errors
   print('SUMMARY',passed,0,flush=True);browser.close()
 finally:
  server.terminate();server.wait(timeout=10)
