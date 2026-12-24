"""Actual synthetic backend via HTTP bridge, injected browser assets; not direct-network QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, uuid, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea190/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea190-browser-') as d:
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
   def login(role):
    a=c['actors'][role];r=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**a}));assert r['status']==200;return {'tenantId':c['tenantId'],'outletId':c['outletId'],'token':json.loads(r['body'])['token'],**({'deviceId':a['deviceId']} if 'deviceId' in a else {})}
   owner=login('owner');p.evaluate("window.__store={};window.__durable={}")
   def load(path,session):
    area='owner' if path.startswith('/owner') else 'ops';A=ROOT/f'apps/{area}-lab';css=(A/'style.css').read_text();css=((ROOT/'apps/owner-lab/style.css').read_text()+css) if area=='ops' else css
    source=(A/'app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/"+area+"'+p)","window.__nav='/"+area+"'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
    p.set_content('<base href="http://tavora.test/"><style>'+css+'</style><div id="app"></div>');p.evaluate('''([path,area,session])=>{window.__path=path;window.__nav=null;window.__uuid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};window.__store[area==='owner'?'tavora.owner.lab.v1':'tavora.ops.session.v1']=JSON.stringify(session);Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};document.onclick=e=>{const a=e.target.closest('a[href^="/owner"],a[href^="/ops"]');if(a){e.preventDefault();window.__nav=a.getAttribute('href')}}}''',[path,area,session]);p.add_script_tag(content='(()=>{'+source+'})()')
   def nav(session):p.wait_for_function('window.__nav!==null');load(p.evaluate('window.__nav'),session)
   # Search by module and title, even with repeated spaces; keyboard shortcut expands sidebar.
   load('/owner',owner);p.get_by_label('Cari menu navigasi').wait_for();p.get_by_role('button',name='Ringkas sidebar').click();p.keyboard.press('/');search=p.get_by_label('Cari menu navigasi');assert search.evaluate('e=>e===document.activeElement');search.fill('keuangan   jurnal');assert '1 menu ditemukan' in p.locator('.ea160-nav-count').inner_text();search.press('Enter');nav(owner);p.get_by_role('heading',name='Jurnal',exact=True).wait_for();print('PASS navigation module search and shortcut from compact sidebar',flush=True)
   def drawer(button,close_label,name,mobile=False):
    button.wait_for();button.click();d=p.locator('dialog.ea14-drawer[open]');d.wait_for();assert d.get_by_role('button',name=close_label).evaluate('e=>e===document.activeElement');assert d.evaluate('e=>e.matches(":modal")');p.wait_for_timeout(400);assert d.evaluate('e=>e.getBoundingClientRect().right<=innerWidth+1');p.screenshot(path=str(OUT/(name+'.png')));return d
   def close(d,button,escape=True):
    if escape:p.keyboard.press('Escape')
    else:d.locator('.ea14-drawer-close').click()
    d.wait_for(state='detached');assert button.evaluate('e=>e===document.activeElement');assert p.evaluate('!document.querySelector("dialog[open]")')
   b=p.locator('.ea18-journal-detail').first;d=drawer(b,'Tutup rincian jurnal','journal_drawer');assert d.get_by_text('Debit dan kredit seimbang',exact=True).count()==1;p.keyboard.press('Tab');assert d.evaluate('e=>e.contains(document.activeElement)');close(d,b);print('PASS journal modal focus, ledger balance and Escape restoration',flush=True)
   load('/owner/stock',owner);b=p.locator('.ea17-stock-detail').first;d=drawer(b,'Tutup detail bahan','stock_drawer');assert d.get_by_text('Stok tersedia bebas',exact=True).count()==1;d.locator('.ea17-stock-history').wait_for();close(d,b,False);print('PASS stock drawer and close button focus restoration',flush=True)
   load('/owner/expenses',owner);b=p.locator('.ea16-expense-detail').first;d=drawer(b,'Tutup detail pengeluaran','expense_drawer');assert d.get_by_text('Nominal pengajuan',exact=True).count()==1;close(d,b);print('PASS expense drawer',flush=True)
   load('/owner/sales',owner);b=p.locator('.ea14-row-detail').first;d=drawer(b,'Tutup detail pembayaran','settlement_drawer');close(d,b);print('PASS settlement drawer',flush=True)
   load('/owner/banks/new',owner);p.get_by_role('button',name='Simpan rekening').wait_for();assert p.locator('.ea190-context a').get_attribute('href')=='/owner/banks';p.get_by_role('button',name='Simpan rekening').click();assert p.locator('.ea190-error-list li').count()==2;assert p.locator('#field-name').evaluate('e=>e===document.activeElement');p.locator('.ea190-field-jump').last.click();assert p.locator('#field-last4').evaluate('e=>e===document.activeElement');p.screenshot(path=str(OUT/'form_validation.png'));p.get_by_label('Empat digit terakhir').fill('1234');assert p.locator('.ea190-error-list li').count()==1;p.get_by_label('Nama rekening').fill('Bank QA EA190');assert p.locator('.ea190-error-list').count()==0;p.get_by_role('button',name='Simpan rekening').click();nav(owner);p.get_by_text('Bank QA EA190',exact=True).wait_for();print('PASS form error jump, resolved errors, breadcrumb and real save',flush=True)
   load('/owner/purchases/new',owner);p.get_by_role('button',name='Tambah baris').click();p.get_by_role('button',name='Ajukan PO').click();assert p.locator('.ea190-error-list li').count()==9;p.get_by_role('button',name='Hapus baris').last.click();assert p.locator('.ea190-error-list li').count()==5;p.locator('.ea190-field-jump').last.click();assert p.locator('#field-unitCost').evaluate('e=>e===document.activeElement');print('PASS repeat-row deletion removes obsolete error targets',flush=True)
   p.set_viewport_size({'width':390,'height':844});load('/owner/journal',owner);b=p.locator('.ea18-journal-detail').first;d=drawer(b,'Tutup rincian jurnal','journal_drawer_mobile');assert d.evaluate('e=>e.scrollWidth<=e.clientWidth+1');p.emulate_media(reduced_motion='reduce');close(d,b);d=drawer(b,'Tutup rincian jurnal','journal_drawer_reduced');assert d.evaluate('e=>getComputedStyle(e).animationName')=='none';close(d,b,False);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');print('PASS mobile drawer and reduced motion',flush=True)
   p.keyboard.press('/');assert p.get_by_label('Cari menu navigasi').evaluate('e=>e===document.activeElement');assert p.locator('#owner-nav').evaluate('e=>e.classList.contains("expanded")');print('PASS mobile shortcut opens menu',flush=True)
   assert not errors,errors;browser.close()
 finally:
  server.terminate();server.wait(timeout=10)
