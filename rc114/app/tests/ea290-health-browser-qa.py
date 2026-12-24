"""Browser smoke on actual synthetic backend. No customer data. Screenshots are QA evidence."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea290/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea290-browser-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';import {inspectColdHealth} from './scripts/ea76-beta-backup.mjs';import {writeFileSync} from 'node:fs';import {join} from 'node:path';const dir=process.argv[1];let rt=await startBeta(dir,{port:0,restaurantDemo:true,premiumDemo:true,liveDemo:true});await rt.close();const report=await inspectColdHealth(dir);if(report.status!=='VERIFIED')throw Error(JSON.stringify(report));writeFileSync(join(dir,'health.json'),JSON.stringify(report));rt=await startBeta(dir,{port:0,existingOnly:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:'),server.stderr.read();c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text());report=json.loads((Path(d)/'health.json').read_text())
  # Check actual server assets separately from injected browser rendering.
  for path,filename in [('/owner-assets/health-report.mjs','health-report.mjs'),('/owner-assets/app.js','app.js'),('/owner-assets/style.css','style.css')]:
   with urllib.request.urlopen(base+path) as r:
    assert r.read()==(ROOT/'apps/owner-lab'/filename).read_bytes();assert "script-src 'self'" in r.headers['Content-Security-Policy']
  with urllib.request.urlopen(base+'/owner/health') as r:assert r.status==200 and b'/owner-assets/app.js' in r.read()
  print('PASS actual HTTP route and asset bytes/CSP headers',flush=True)
  def login(role):
   actor=c['actors'][role]; req=urllib.request.Request(base+'/api/v1/identity/'+c['tenantId']+'/login',data=json.dumps({'outletId':c['outletId'],**actor}).encode(),headers={'Content-Type':'application/json'},method='POST');r=json.load(urllib.request.urlopen(req));return dict(tenantId=c['tenantId'],outletId=c['outletId'],token=r['token'])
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
   def load(role):
    sess=login(role);A=ROOT/'apps/owner-lab';css=(A/'style.css').read_text();module=(A/'health-report.mjs').read_text().replace('export const ','const ').replace('export function ','function ');source=(A/'app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/owner'+p)","window.__nav='/owner'+p").replace("await import('/owner-assets/health-report.mjs')",'healthModule');p.set_content('<style>'+css+'</style><div id="app"></div>');p.evaluate("""(s)=>{window.__path='/owner/health';window.__store['tavora.owner.lab.v1']=JSON.stringify(s);Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};}""",sess);p.add_script_tag(content='(()=>{const healthModule=(()=>{'+module+';return {parseHealthReport,MAX_HEALTH_BYTES};})();'+source+'})()')
   load('owner');p.get_by_role('heading',name='Kesehatan operasional').wait_for();p.get_by_label('File laporan JSON').wait_for();assert p.get_by_text('Snapshot historis, bukan status live').is_visible();p.screenshot(path=str(OUT/'health-empty.png'));print('PASS injected route, owner navigation, empty state',flush=True)
   start=len(requests);p.get_by_label('File laporan JSON').set_input_files({'name':'health.json','mimeType':'application/json','buffer':json.dumps(report).encode()});p.get_by_role('heading',name='Pemeriksaan terpilih dilaporkan lulus').wait_for();assert p.get_by_text('Purchase order',exact=True).is_visible();assert p.get_by_text('Format laporan diterima. Sumber belum diautentikasi.').is_visible();assert all(m=='GET' and data is None for m,path,data in requests[start:]);p.screenshot(path=str(OUT/'health-desktop.png'),full_page=True);print('PASS real cold report, no upload or mutation',flush=True)
   p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(OUT/'health-mobile.png'),full_page=True);print('PASS mobile no horizontal overflow',flush=True)
   bad=dict(report,status='BLOCKED',code='CHECKS_REQUIRE_REVIEW',checks=dict(report['checks'],inventory={'status':'BLOCKED','code':'TRANSFER_DOCUMENT_MISMATCH'}));p.get_by_label('File laporan JSON').set_input_files({'name':'blocked.json','mimeType':'application/json','buffer':json.dumps(bad).encode()});p.get_by_role('heading',name='Memerlukan pemeriksaan').wait_for();assert p.get_by_text('TRANSFER_DOCUMENT_MISMATCH',exact=True).is_visible();p.screenshot(path=str(OUT/'health-blocked.png'),full_page=True)
   p.get_by_label('File laporan JSON').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"secret":"DO_NOT_DISPLAY"}'});p.get_by_text('Laporan ditolak.',exact=False).wait_for();assert not p.get_by_text('TRANSFER_DOCUMENT_MISMATCH',exact=True).count();assert not p.get_by_text('DO_NOT_DISPLAY',exact=False).count();p.get_by_role('button',name='Bersihkan laporan').click();assert p.get_by_text('Belum ada laporan dipilih.').is_visible();print('PASS blocked state, invalid replacement clears previous result and reset',flush=True)
   # Buyer cannot enter supervisor route. Account name sourced from fixture only, not printed.
   role=next((x for x in ['BUY','buyer'] if x in c['actors']),None);assert role is not None
   load(role);p.get_by_role('heading',name='Halaman tidak tersedia').wait_for();assert not p.get_by_label('File laporan JSON').count();print('PASS buyer denied direct route',flush=True)
   manager=next((x for x in ['MGR','manager'] if x in c['actors']),None);assert manager is not None
   load(manager);p.get_by_label('File laporan JSON').wait_for();p.get_by_label('File laporan JSON').set_input_files({'name':'health.json','mimeType':'application/json','buffer':json.dumps(report).encode()});p.get_by_role('heading',name='Pemeriksaan terpilih dilaporkan lulus').wait_for();print('PASS manager access',flush=True)
   assert not errors,errors;b.close()
 finally:
  server.terminate();server.wait(timeout=15)
