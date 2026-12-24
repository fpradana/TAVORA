"""Chromium injected DOM + actual HTTP backend via explicit Playwright binding.
Browser navigation/storage/fetch are simulated; HTTP requests use a local bridge; this is not direct-network E2E or native QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, time, sys, uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/screenshots_beta_prep03';OUT.mkdir(exist_ok=True)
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
   def order():
    w.locator('#f-qty1').fill('2');w.locator('#opt-1-egg').check();click(w,'Tambah item');w.locator('#f-item2').select_option('tea');w.screenshot(path=str(OUT/'19_ops_waiter.png'),full_page=True);click(w,'Kirim ke kasir');ack(w);title(w,'Pesanan waiter');w.get_by_text('Menunggu kasir',exact=True).wait_for()
   check('waiter multi-item modifier, actual submit and acknowledgement',order)
   def accept():
    title(cash,'Kasir');cash.get_by_role('button',name='Terima pesanan').wait_for(timeout=12000);cash.screenshot(path=str(OUT/'20_ops_cashier.png'),full_page=True);click(cash,'Terima pesanan');ack(cash);cash.get_by_role('link',name='Buka tagihan').click();nav(cash);cash.get_by_text('Pesanan belum seluruhnya disajikan.',exact=True).wait_for();assert cash.get_by_role('button',name='Bayar',exact=False).count()==0
   check('cashier acceptance, deep link, unserved payment disabled',accept)
   def cook():
    title(k,'Kitchen display');k.get_by_role('button',name='Mulai memasak').wait_for(timeout=12000);k.screenshot(path=str(OUT/'21_ops_kitchen.png'),full_page=True);click(k,'Mulai memasak');ack(k);click(k,'Siap disajikan');ack(k);w.get_by_role('link',name='Penyajian').click();nav(w);title(w,'Penyajian');click(w,'Tandai disajikan');ack(w)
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
   def promotion():
    w.get_by_role('link',name='Pesanan',exact=True).click();nav(w);w.get_by_role('link',name='Buat pesanan').first.click();nav(w);w.locator('#f-table').select_option('t1');w.locator('#f-guests').fill('2');w.locator('#f-item1').select_option('rice');w.locator('#f-qty1').fill('2');click(w,'Kirim ke kasir');ack(w)
    cash.get_by_role('link',name='Kasir',exact=True).click();nav(cash);click(cash,'Terima pesanan');ack(cash);cash.get_by_role('link',name='Buka tagihan').click();nav(cash)
    reload(k);click(k,'Mulai memasak');ack(k);click(k,'Siap disajikan');ack(k);w.get_by_role('link',name='Penyajian').click();nav(w);click(w,'Tandai disajikan');ack(w);reload(cash);cash.locator('#f-member').wait_for()
    cash.locator('#f-voucher').fill('OPS10');assert cash.locator('form button[type=submit]').is_disabled();click(cash,'Periksa member & voucher');cash.locator('#f-voucher-error').get_by_text('Voucher memerlukan member aktif.').wait_for();cash.locator('#f-member').fill(cfg['memberId']);click(cash,'Periksa member & voucher');cash.get_by_text('Member aktif. Voucher valid saat diperiksa;',exact=False).wait_for();assert '69.300' in cash.locator('form button[type=submit]').inner_text();cash.locator('#f-voucher').fill('WRONG');assert cash.locator('form button[type=submit]').is_disabled();cash.locator('#f-voucher').fill('OPS10');click(cash,'Periksa member & voucher');cash.get_by_text('Member aktif. Voucher valid saat diperiksa;',exact=False).wait_for();cash.locator('#f-received').fill('100000');cash.screenshot(path=str(OUT/'25_ops_voucher_checkout.png'),full_page=True);cash.locator('form button[type=submit]').click();nav(cash);cash.get_by_text('Poin diperoleh: 6',exact=True).wait_for();assert '30.700' in cash.locator('.ops-total').inner_text();click(cash,'Konfirmasi dan kembali');nav(cash)
   check('member validation, quote invalidation, discounted payment and loyalty on actual backend',promotion)
   def shift_workflow():
    # Settle historical receipts before opt-in. Real owner API, browser cash UI.
    t=c['tenantId'];a=c['actors']['owner']
    login_result=bridge('/api/v1/identity/'+t+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],'username':a['username'],'password':a['password']}));assert login_result['status']==200
    token=json.loads(login_result['body'])['token'];headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'}
    def owner(mod,op,data=None):
     r=bridge('/api/v1/'+mod+'/'+t+'/'+op,'POST' if data is not None else 'GET',headers,json.dumps(data) if data is not None else None);assert r['status']==200,r;return json.loads(r['body'])
    for sale in owner('finance','settlements')['settlements']:
     owner('finance','remit',{'commandId':str(uuid.uuid4()),'orderId':sale['order_id'],'counted':sale['amount'],'reason':'Synthetic handover'})
    owner('shifts','enable',{'commandId':str(uuid.uuid4())});load(cash,'/ops/shifts');title(cash,'Shift kasir');cash.get_by_role('link',name='Buka shift').click();nav(cash);cash.locator('#f-opening').fill('-1');click(cash,'Buka shift');assert cash.locator('#f-opening-error').inner_text();cash.locator('#f-opening').fill('50000');click(cash,'Buka shift');ack(cash);cash.get_by_role('heading',name='Shift aktif').wait_for();cash.screenshot(path=str(OUT/'26_shift_active.png'),full_page=True)
    cash.get_by_role('link',name='Hitung dan tutup shift').click();nav(cash);cash.locator('#f-counted').fill('49000');click(cash,'Ajukan penutupan');assert cash.locator('#f-reason-error').inner_text();cash.locator('#f-reason').fill('Synthetic shortage');click(cash,'Ajukan penutupan');ack(cash);cash.get_by_text('Menunggu review manager. Pembayaran baru terkunci.',exact=True).wait_for();x=owner('shifts','list')['shifts'][0];assert x['closing']['variance']==-1000 and x['status']=='REVIEW';owner('shifts','approve',{'commandId':str(uuid.uuid4()),'shiftId':x['id'],'version':x['version'],'reason':'Verified shortage'});reload(cash);cash.get_by_role('heading',name='Tidak ada shift aktif').wait_for()
   check('real HTTP shift opening, inline variance reason, independent review and history',shift_workflow)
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
