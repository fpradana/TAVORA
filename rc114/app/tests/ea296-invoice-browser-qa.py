"""Browser smoke on actual synthetic backend. No customer data. Screenshots are QA evidence."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, os, uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea296/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea296-browser-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';import {inspectColdHealth} from './scripts/ea76-beta-backup.mjs';import {writeFileSync} from 'node:fs';import {join} from 'node:path';const dir=process.argv[1];let rt=await startBeta(dir,{port:0,restaurantDemo:true,premiumDemo:true,liveDemo:true});await rt.close();const report=await inspectColdHealth(dir);if(report.status!=='VERIFIED')throw Error(JSON.stringify(report));writeFileSync(join(dir,'health.json'),JSON.stringify(report));rt=await startBeta(dir,{port:0,existingOnly:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:'),server.stderr.read();c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text());report=json.loads((Path(d)/'health.json').read_text())
  # Check actual server assets separately from injected browser rendering.
  for path,filename in [('/owner-assets/invoice-worklist.mjs','invoice-worklist.mjs'),('/owner-assets/app.js','app.js'),('/owner-assets/style.css','style.css')]:
   with urllib.request.urlopen(base+path) as r:
    assert r.read()==(ROOT/'apps/owner-lab'/filename).read_bytes();assert "script-src 'self'" in r.headers['Content-Security-Policy']
  with urllib.request.urlopen(base+'/owner/invoices') as r:assert r.status==200 and b'/owner-assets/app.js' in r.read()
  print('PASS actual HTTP route and asset bytes/CSP headers',flush=True)
  def login(role):
   actor=c['actors'][role]; req=urllib.request.Request(base+'/api/v1/identity/'+c['tenantId']+'/login',data=json.dumps({'outletId':c['outletId'],**actor}).encode(),headers={'Content-Type':'application/json'},method='POST');r=json.load(urllib.request.urlopen(req));return dict(tenantId=c['tenantId'],outletId=c['outletId'],token=r['token'])
  # Synthetic setup through real authenticated API, separate from read-only UI actions.
  def cmd(role,mod,op,body,key=None):
   sess=login(role);data=json.dumps(dict(body,commandId=key or str(uuid.uuid4()))).encode();req=urllib.request.Request(base+'/api/v1/'+mod+'/'+c['tenantId']+'/'+op,data=data,headers={'Content-Type':'application/json','Authorization':'Bearer '+sess['token']},method='POST')
   with urllib.request.urlopen(req,timeout=12) as response:return json.load(response)
  finrole='owner'
  for i in range(2):
   po=cmd('BUY','inventory','purchase',{'supplierId':'supplier-demo','lines':[{'ingredientId':'rice','unit':'kg','qty':1,'unitCost':20000}]})
   cmd('owner','inventory','approve',{'orderId':po['id'],'version':1,'reason':'Synthetic test approval'})
   rec='ea296-receipt-'+str(i);cmd('INV','inventory','receive',{'orderId':po['id'],'version':2,'lines':[{'ingredientId':'rice','qty':1}]},rec)
   inv='ea296-invoice-'+str(i);cmd(finrole,'finance','invoice',{'receiptId':rec,'invoiceNo':'EA296-'+str(i),'amount':20000},inv)
   if i==1:
    request='ea296-payment';cmd(finrole,'finance','request-payment',{'invoiceId':inv,'amount':10000,'expectedPaid':0,'reason':'Synthetic partial payment'},request);cmd('MGR','finance','approve-payment',{'requestId':request,'reason':'Synthetic payment verification'})
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':1440,'height':960});p.set_default_timeout(9000);errors=[];requests=[];p.on('pageerror',lambda e:errors.append(str(e)))
   # Browser sandbox blocks navigation: bridge real backend HTTP, inject exact source with module binding adapted.
   # Not direct navigation, CSP or browser network acceptance.
   def bridge(path,method,headers,data):
    requests.append((method,path,data));headers={k:v for k,v in headers.items() if k.lower() in ('authorization','content-type','accept')}
    try:resp=urllib.request.urlopen(urllib.request.Request(base+path,data=data.encode() if data is not None else None,headers=headers,method=method),timeout=12)
    except urllib.error.HTTPError as e:resp=e
    result={'status':resp.status,'body':resp.read().decode()};resp.close();return result
   p.expose_function('__http',bridge);p.evaluate('window.__store={};window.__durable={}')
   def load(role,path='/owner/invoices'):
    sess=login(role);A=ROOT/'apps/owner-lab';css=(A/'style.css').read_text();module=(A/'invoice-worklist.mjs').read_text().replace('export const ','const ').replace('export function ','function ');source=(A/'app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/owner'+p)","window.__nav='/owner'+p").replace("await import('/owner-assets/invoice-worklist.mjs')",'invoiceModule');p.set_content('<style>'+css+'</style><div id="app"></div>');p.evaluate("""([s,path])=>{window.__path=path;window.__store['tavora.owner.lab.v1']=JSON.stringify(s);Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};}""",[sess,path]);p.add_script_tag(content='(()=>{const invoiceModule=(()=>{'+module+';return {invoiceWorklist,receiptCandidates};})();'+source+'})()')
   load('owner');p.get_by_role('heading',name='Utang supplier',exact=True).wait_for();p.get_by_label('Filter status').wait_for();assert p.get_by_label('Filter status').input_value()=='';assert p.get_by_text('SISA UTANG PADA DAFTAR').is_visible();assert p.get_by_text('Ringkasan mencakup data yang dimuat sebelum filter',exact=False).is_visible();n=p.locator('tbody tr').count();assert n>0;print('PASS invoice overview and loaded rows: '+str(n),flush=True)
   statuses=[o.get_attribute('value') for o in p.get_by_label('Filter status').locator('option').all() if o.get_attribute('value')];assert statuses
   for st in statuses:
    p.get_by_label('Filter status').select_option(st);assert p.get_by_label('Filter status').input_value()==st;assert p.locator('tbody tr').count()>=1
   p.get_by_role('button',name='Reset filter').click();assert p.get_by_label('Filter status').input_value()=='';assert p.locator('tbody tr').count()==n
   p.screenshot(path=str(OUT/'invoices-desktop.png'),full_page=True);print('PASS invoice status filtering and reset',flush=True)
   href=p.locator('tbody a').first.get_attribute('href');load('owner',href);p.get_by_role('heading',name='Detail invoice').wait_for();assert p.get_by_text('Referensi sumber',exact=True).is_visible();assert p.get_by_text('SISA UTANG',exact=True).is_visible();print('PASS invoice detail and source reference',flush=True)
   load('owner');p.get_by_label('Filter status').wait_for();p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(OUT/'invoices-mobile.png'),full_page=True);print('PASS 390px mobile layout',flush=True)
   p.set_viewport_size({'width':1440,'height':960});load('owner','/owner/purchases');p.get_by_role('heading',name='Pembelian',exact=True).wait_for();p.get_by_label('Filter status').wait_for();assert p.locator('tbody a').count()>0;p.screenshot(path=str(OUT/'purchases-desktop.png'),full_page=True);print('PASS purchase worklist renders',flush=True)
   buyer=next(x for x in ['BUY','buyer'] if x in c['actors']);load(buyer,'/owner/purchases');p.get_by_label('Filter status').wait_for();assert p.locator('tbody a').count()>0;assert not p.locator('tbody a[href$="/review"]').count();assert not p.locator('tbody a[href$="/receive"]').count();load(buyer);p.get_by_role('heading',name='Halaman tidak tersedia').wait_for();print('PASS buyer scope and no unauthorized action links',flush=True)
   load('owner','/owner/invoices/new');p.get_by_role('heading',name='Catat invoice',exact=True).wait_for();assert p.get_by_text('Tidak ada kandidat penerimaan pada daftar',exact=True).count() or p.get_by_label('Referensi penerimaan',exact=False).count();print('PASS invoice creation candidate state',flush=True)
   assert not errors,errors;assert not [r for r in requests if r[0]!='GET'];b.close()
 finally:
  server.terminate();server.wait(timeout=15)
