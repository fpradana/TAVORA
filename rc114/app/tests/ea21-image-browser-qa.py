"""Actual synthetic backend via HTTP bridge, injected browser assets; not direct-network QA."""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, uuid, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/screenshots_ea21';OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea21-browser-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,premiumDemo:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:'),'QA server startup failed'
  c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text()); calls=[]
  def bridge(path,method,headers,data):
   headers={k:v for k,v in headers.items() if k.lower() in ('authorization','content-type')}
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data.encode() if data is not None else None),timeout=12)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();r.close();calls.append((path,status));return {'status':status,'body':body}
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=browser.new_page(viewport={'width':1440,'height':960});p.set_default_timeout(7000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.expose_function('__http',bridge)
   p.route('http://tavora.test/customer-assets/images/**',lambda route: route.fulfill(status=200,body=urllib.request.urlopen(base+route.request.url.split('tavora.test',1)[1],timeout=5).read(),content_type='image/webp' if route.request.url.endswith('.webp') else 'image/svg+xml'))
   def login(role):
    a=c['actors'][role];r=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**a}));assert r['status']==200;return {'tenantId':c['tenantId'],'outletId':c['outletId'],'token':json.loads(r['body'])['token'],**({'deviceId':a['deviceId']} if 'deviceId' in a else {})}
   owner=login('owner');cash=login('CASH');p.evaluate("window.__store={};window.__durable={}")
   def load(path,session):
    area='owner' if path.startswith('/owner') else 'ops';A=ROOT/f'apps/{area}-lab';css=(A/'style.css').read_text();css=((ROOT/'apps/owner-lab/style.css').read_text()+css) if area=='ops' else css
    source=(A/'app.js').read_text().replace('location.pathname','window.__path').replace("location.assign('/"+area+"'+p)","window.__nav='/"+area+"'+p").replace('location.reload()','window.__nav=window.__path').replace('crypto.randomUUID()','window.__uuid()')
    p.set_content('<base href="http://tavora.test/"><style>'+css+'</style><div id="app"></div>');p.evaluate('''([path,area,session])=>{window.__path=path;window.__nav=null;window.__uuid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};window.__store[area==='owner'?'tavora.owner.lab.v1':'tavora.ops.session.v1']=JSON.stringify(session);Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__durable[k]??null,setItem:(k,v)=>window.__durable[k]=v,removeItem:k=>delete window.__durable[k]}});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,fn)=>fn()}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};document.onclick=e=>{const a=e.target.closest('a[href^="/owner"],a[href^="/ops"]');if(a){e.preventDefault();window.__nav=a.getAttribute('href')}}}''',[path,area,session]);p.add_script_tag(content='(()=>{'+source+'})()')
   def nav(session):p.wait_for_function('window.__nav!==null');load(p.evaluate('window.__nav'),session)
   from PIL import Image
   from io import BytesIO
   im=Image.open(ROOT/'apps/unified-lab/menu-images/rice.webp').convert('RGBA');im.thumbnail((440,440));photo=Image.new('RGBA',(600,540),(250,248,243,255));photo.alpha_composite(im,((600-im.width)//2,(540-im.height)//2));buf=BytesIO();photo.convert('RGB').save(buf,format='JPEG',quality=95)
   load('/owner/catalog/rice/edit',owner);p.get_by_label('Pilih foto produk').wait_for();p.get_by_label('Pilih foto produk').set_input_files({'name':'foto-demo.jpg','mimeType':'image/jpeg','buffer':buf.getvalue()});p.get_by_label('Mode pengolahan gambar').select_option('flat');p.get_by_role('button',name='Proses & preview').click();p.wait_for_function("document.querySelector('.ea21-image-status').textContent.includes('Gambar siap')",timeout=20000);assert p.locator('.ea21-image-compare button').count()==2;assert p.locator('#field-imageKey').input_value().startswith('upload-');p.screenshot(path=str(OUT/'image_studio.png'),full_page=True);key=p.locator('#field-imageKey').input_value();p.get_by_role('button',name='Publikasikan menu').click();nav(owner);p.locator('.ea18-product').first.wait_for();m=json.loads(bridge('/customer-api/menu','GET',{},None)['body']);assert next(x for x in m['items'] if x['id']=='rice')['imageUrl'].endswith(key+'.webp');print('PASS upload, preview and publish',flush=True)
   load('/owner/catalog/rice/edit',owner);p.locator('#field-imageKey').wait_for();assert p.locator('#field-imageKey').input_value()==key;p.locator('#field-imageKey').select_option(key.replace('upload-','original-'));p.get_by_role('button',name='Publikasikan menu').click();nav(owner);p.locator('.ea18-product').first.wait_for();m=json.loads(bridge('/customer-api/menu','GET',{},None)['body']);assert next(x for x in m['items'] if x['id']=='rice')['imageUrl'].endswith(key.replace('upload-','original-')+'.webp');print('PASS restore original on reopen',flush=True)
   p.set_viewport_size({'width':390,'height':844});load('/owner/catalog/rice/edit',owner);p.get_by_label('Pilih foto produk').wait_for();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(OUT/'image_studio_mobile.png'),full_page=True);print('PASS mobile layout',flush=True)
   assert not errors,errors;browser.close();print('SUMMARY 3 PASS 0 FAIL',flush=True)
 finally:
  server.terminate();server.wait(timeout=15)
