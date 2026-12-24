from pathlib import Path
import subprocess,tempfile,urllib.request,urllib.error,json,uuid,os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/screenshots_ea04/compat';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:');drop=[False];calls=[]
  def bridge(path,method,headers,data):
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data.encode() if data else None),timeout=10)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();r.close();calls.append((path,method,data,status))
   if drop[0] and method=='POST' and status==200:drop[0]=False;return {'drop':True}
   return {'status':status,'body':body}
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});page.set_default_timeout(7000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('__http',bridge);page.expose_function('__uuid',lambda:str(uuid.uuid4()));page.evaluate('window.__store={}');
   html=(ROOT/'apps/unified-lab/customer.html').read_text().replace('<script type="module" src="/customer-assets/app.js"></script>','').replace('<link rel="stylesheet" href="/customer-assets/style.css">','<style>'+(ROOT/'apps/unified-lab/customer.css').read_text()+'</style>');source=(ROOT/'apps/unified-lab/customer.js').read_text()
   def load():
    page.set_content(html);page.evaluate("""()=>{Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);if(r.drop)throw Error('LOST_RESPONSE');return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};crypto.randomUUID=()=>window.__uuidValue; }""");page.evaluate('async()=>window.__uuidValue=await window.__uuid()');page.add_script_tag(content='(()=>{'+source+'})()');page.get_by_role('heading',name='Nasi Goreng',exact=True).wait_for()
   load();page.locator('#table').select_option('t1');page.locator('#guests').fill('2');page.locator('[data-item-id=rice] .add').click();page.get_by_label('Telur +',exact=False).check();page.get_by_role('button',name='Tambah jumlah',exact=True).click();page.locator('.detail-add').click();page.locator('[data-item-id=tea] .add').click();page.locator('.detail-add').click();assert '109.725' in page.locator('#totals').inner_text();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(OUT/'customer_mobile.png'),full_page=True);print('PASS mobile menu, modifier, cart, totals, no overflow',flush=True)
   page.set_viewport_size({'width':1440,'height':900});page.screenshot(path=str(OUT/'customer_desktop.png'),full_page=True);page.locator('#guests').fill('3');page.locator('#send').click();assert '1–2' in page.locator('#error').inner_text();page.locator('#guests').fill('2');drop[0]=True;page.locator('#send').click();page.get_by_role('heading',name='Pesanan belum terkonfirmasi').wait_for();page.get_by_role('button',name='Kirim ulang').click();page.get_by_role('heading',name='Menunggu konfirmasi kasir').wait_for();posts=[x for x in calls if x[1]=='POST'];assert len(posts)==2 and posts[0][2]==posts[1][2];page.screenshot(path=str(OUT/'customer_order_sent.png'),full_page=True);assert not errors,errors;print('PASS guest validation, lost response, same-ID retry, success UI',flush=True);b.close()
 finally:
  server.terminate();server.wait(timeout=10)
