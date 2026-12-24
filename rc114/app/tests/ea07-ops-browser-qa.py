"""Chromium injected DOM + actual HTTP backend via explicit Playwright binding.
Browser navigation/storage/fetch are simulated; HTTP requests use a local bridge; this is not direct-network E2E or native QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, time, sys, uuid, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/screenshots_ea07/ops';OUT.mkdir(exist_ok=True)
passed=0
with tempfile.TemporaryDirectory(prefix='tavora-ops-browser-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:'),'QA server startup failed'
  c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text());drop={'settle':False};calls=[]
  def bridge(path,method,headers,data):
   headers={k:v for k,v in headers.items() if k.lower() in ('authorization','content-type')};data=data.encode() if data is not None else None
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data),timeout=12)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();calls.append((path,method,data,status));r.close()
   if drop['settle'] and path.endswith('/settle') and status==200:drop['settle']=False;return {'drop':True}
   return {'status':status,'body':body}
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);ctx=browser.new_context(viewport={'width':1440,'height':900});errors=[]
   css=(ROOT/'apps/owner-lab/style.css').read_text()+(ROOT/'apps/ops-lab/style.css').read_text()
   source=(ROOT/'apps/ops-lab/app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/ops'+p)","window.__nav='/ops'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
   def page():
    p=ctx.new_page();p.route('http://tavora.test/customer-assets/images/**',lambda route: route.fulfill(status=200,body=urllib.request.urlopen(base+route.request.url.split('tavora.test',1)[1],timeout=5).read(),content_type='image/webp' if route.request.url.endswith('.webp') else 'image/svg+xml'));p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));p.expose_function('__http',bridge);p.expose_function('__uuidPy',lambda:str(uuid.uuid4()));p.evaluate("window.__store={};window.__durable={}");return p
   def load(p,path):
    # Same tab storage persists; simulate a full document load, not real URL navigation.
    p.set_content('<base href="http://tavora.test/"><style>'+css+'</style><div id="app"></div>');p.evaluate(r'''([path,id])=>{window.__path=path;window.__nav=null;window.__uuid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);if(r.drop)throw Error('SIMULATED_RESPONSE_LOSS');return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};document.onclick=e=>{const a=e.target.closest('a[href^="/ops"]');if(a){e.preventDefault();window.__nav=a.getAttribute('href')}}}  ''',[path,'']);p.add_script_tag(content='(()=>{'+source+'})()')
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
   def open_shift():
    cash.get_by_role('link',name='Shift kasir',exact=True).click();nav(cash);cash.get_by_role('link',name='Buka shift').click();nav(cash);cash.locator('#f-opening').fill('-1');click(cash,'Buka shift');assert cash.locator('#f-opening-error').inner_text();cash.locator('#f-opening').fill('50000');click(cash,'Buka shift');ack(cash);title(cash,'Shift aktif');load(cash,'/ops/cashier');title(cash,'Kasir')
   check('strict beta shift opening and invalid opening amount',open_shift)
   def validation():
    w.get_by_role('link',name='Buat pesanan').first.click();nav(w);title(w,'Buat pesanan');click(w,'Kirim ke kasir');assert w.locator('#f-table-error').inner_text();w.locator('.table-choice').first.click();assert w.locator('#f-table').input_value()=='t1';assert w.locator('.table-choice').first.get_attribute('aria-pressed')=='true';w.locator('#f-guests').fill('3');w.get_by_role('button',name='Pilih Nasi Goreng',exact=True).click();assert w.locator('#f-item1').input_value()=='rice';assert w.locator('.product-choice img').first.evaluate('e=>e.complete && e.naturalWidth>0');click(w,'Kirim ke kasir');assert 'kapasitas' in w.locator('#f-guests-error').inner_text();w.locator('#f-guests').fill('2')
   check('required and capacity inline errors',validation)
   def order():
    w.locator('#f-qty1').fill('2');w.locator('#opt-1-egg').check();w.get_by_role('button',name='Pilih Es Teh',exact=True).click();assert w.locator('#f-item2').input_value()=='tea';w.screenshot(path=str(OUT/'19_ops_waiter.png'),full_page=True);click(w,'Kirim ke kasir');ack(w);title(w,'Pesanan waiter');w.get_by_text('Menunggu kasir',exact=True).wait_for()
   check('waiter multi-item modifier, actual submit and acknowledgement',order)
   def accept():
    reload(cash);title(cash,'Kasir');cash.get_by_role('button',name='Terima pesanan').wait_for(timeout=12000);cash.screenshot(path=str(OUT/'20_ops_cashier.png'),full_page=True);click(cash,'Terima pesanan');ack(cash);cash.get_by_role('link',name='Buka tagihan').click();nav(cash);cash.get_by_text('Pesanan belum seluruhnya disajikan.',exact=True).wait_for();assert cash.get_by_role('button',name='Bayar',exact=False).count()==0
   check('cashier acceptance, deep link, unserved payment disabled',accept)
   def cook():
    reload(k);title(k,'Kitchen display');k.get_by_role('button',name='Mulai memasak').wait_for(timeout=12000);k.screenshot(path=str(OUT/'21_ops_kitchen.png'),full_page=True);assert k.locator('[data-lane=QUEUED] .panel').count()==1;click(k,'Mulai memasak');ack(k);assert k.locator('[data-lane=PREPARING] .panel').count()==1;k.screenshot(path=str(OUT/'21_ops_kitchen_preparing.png'),full_page=True);click(k,'Siap disajikan');ack(k);w.get_by_role('link',name='Penyajian').click();nav(w);title(w,'Penyajian');click(w,'Tandai disajikan');ack(w)
   check('kitchen start, ready and waiter served on actual backend',cook)
   def payment():
    global cash
    reload(cash);cash.locator('#f-received').wait_for(timeout=5000)
    print('Checkout field visible',flush=True)
    cash.locator('#f-received').fill('100');cash.locator('form button[type=submit]').click(timeout=5000);assert cash.locator('#f-received-error').inner_text()
    print('Underpayment inline validation passed',flush=True)
    cash.locator('#f-received').fill('150000');cash.screenshot(path=str(OUT/'22_ops_checkout.png'),full_page=True,timeout=5000)
    drop['settle']=True;cash.locator('form button[type=submit]').click(timeout=5000);nav(cash);title(cash,'Pemulihan operasi');cash.get_by_role('button',name='Kirim ulang command yang sama').wait_for(timeout=5000)
    print('Lost response observed',flush=True)
    durable=cash.evaluate('window.__durable');assert durable;cash.close();cash=page();cash.evaluate('d=>window.__durable=d',durable);login(cash,'CASH','/recovery');title(cash,'Pemulihan operasi');click(cash,'Kirim ulang command yang sama');nav(cash);cash.get_by_text('Server telah mengonfirmasi operasi.',exact=True).wait_for();assert '40.275' in cash.locator('.ops-total').inner_text();settles=[x for x in calls if x[0].endswith('/settle')];assert len(settles)==2 and settles[0][2]==settles[1][2] and all(x[3]==200 for x in settles);cash.screenshot(path=str(OUT/'23_ops_receipt.png'),full_page=True,timeout=5000);click(cash,'Konfirmasi dan kembali');nav(cash);title(cash,'Kasir');cash.get_by_text('Belum ada tagihan.',exact=True).wait_for()
   check('lost response after actual commit, reload, exact replay, receipt, table release',payment)
   def history():
    cash.get_by_role('link',name='Riwayat struk').click();nav(cash);title(cash,'Riwayat struk');cash.get_by_text('Rp\u00a0109.725',exact=True).wait_for();assert cash.get_by_text('Kembalian Rp',exact=False).count()==1
   check('actor/device-scoped receipt history on actual backend',history)
   def shift_workflow():
    t=c['tenantId'];tokens={}
    for role in ['owner','MGR']:
     a=c['actors'][role];r=bridge('/api/v1/identity/'+t+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],'username':a['username'],'password':a['password']}));assert r['status']==200;tokens[role]=json.loads(r['body'])['token']
    def call(role,mod,op,data=None):
     r=bridge('/api/v1/'+mod+'/'+t+'/'+op,'POST' if data is not None else 'GET',{'Authorization':'Bearer '+tokens[role],'Content-Type':'application/json'},json.dumps(data) if data is not None else None);assert r['status']==200,r;return json.loads(r['body'])
    load(cash,'/ops/shifts');title(cash,'Shift aktif');cash.get_by_role('link',name='Hitung dan tutup shift').click();nav(cash);cash.locator('#f-counted').fill('159725');click(cash,'Ajukan penutupan');ack(cash)
    x=call('owner','shifts','list')['shifts'][0];assert x['closing']['variance']==0 and x['status']=='CLOSED',x
    h=call('owner','finance','request-handover',{'commandId':str(uuid.uuid4()),'shiftId':x['id'],'amount':109725,'expectedPaid':0,'reason':'Synthetic count'})
    call('MGR','finance','approve-handover',{'commandId':str(uuid.uuid4()),'requestId':h['id'],'reason':'Independent count'})
    report=call('owner','finance','report');assert report['drawer']==0 and report['treasuryCash']==109725 and report['balanceSheet']['difference']==0,report
   check('strict shift close, independent handover and balanced report via HTTP',shift_workflow)
   def denied():
    load(k,'/ops/cashier');title(k,'Halaman tidak tersedia');assert k.get_by_role('link',name='Kasir').count()==0
   def receipt_detail():
    load(cash,'/ops/receipts');title(cash,'Riwayat struk');cash.get_by_role('link',name='Detail struk').first.click();nav(cash);title(cash,'Detail struk');assert 'Kembalian' in cash.locator('#main').inner_text();cash.screenshot(path=str(OUT/'31_ops_receipt_detail.png'),full_page=True)
   check('receipt detail uses actual backend and scoped deep link',receipt_detail)
   def print_layout():
    paper=cash.locator('.receipt-paper');assert paper.count()==1;assert 'DATA SINTETIS' in paper.inner_text();assert paper.locator('.receipt-item').count()>0;assert 'Refund berikutnya' in paper.inner_text();assert any('/receipts/' in x[0] and x[1]=='GET' and x[3]==200 for x in calls)
    cash.locator('#receipt-paper-size').select_option('58');assert paper.evaluate("e=>e.classList.contains('paper-58')");cash.emulate_media(media='print');assert cash.locator('.opsbar').is_hidden();assert cash.locator('.receipt-controls').is_hidden();assert paper.is_visible();assert paper.evaluate('e=>e.scrollWidth<=e.clientWidth+1');w58=paper.bounding_box()['width'];paper.screenshot(path=str(OUT/'receipt_58mm_print.png'));cash.emulate_media(media='screen')
    cash.locator('#receipt-paper-size').select_option('80');cash.emulate_media(media='print');assert paper.bounding_box()['width']>w58;assert paper.evaluate('e=>e.scrollWidth<=e.clientWidth+1');paper.screenshot(path=str(OUT/'receipt_80mm_print.png'));cash.emulate_media(media='screen')
   check('receipt item snapshot and print-only 58/80 mm layouts',print_layout)
   def print_readonly():
    before=len(calls);cash.evaluate('()=>{window.__printCalls=0;window.print=()=>window.__printCalls++}');click(cash,'Cetak salinan');click(cash,'Cetak salinan');assert cash.evaluate('window.__printCalls')==2;assert len(calls)==before;assert 'Status cetak fisik tidak diketahui' in cash.locator('.receipt-controls').inner_text()
   check('repeated print requests do not mutate settlement; dialog invocation stub',print_readonly)

   check('wrong-role direct route denied',denied)
   def mobile():
    w.set_viewport_size({'width':390,'height':844});load(w,'/ops/waiter/new');title(w,'Buat pesanan');assert w.evaluate('document.documentElement.scrollWidth <= innerWidth');w.screenshot(path=str(OUT/'24_ops_phone.png'),full_page=True);assert not errors,errors
   check('390px no horizontal overflow and no uncaught errors',mobile)
   browser.close()
  print('PASS',passed,'injected DOM + HTTP bridge scenarios')
 finally:
  server.terminate()
  try:server.wait(timeout=5)
  except subprocess.TimeoutExpired:server.kill();server.wait()
