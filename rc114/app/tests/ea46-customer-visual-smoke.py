from pathlib import Path
import subprocess,tempfile,urllib.request,urllib.error,json,base64,uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'docs/qa_ea46/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,premiumDemo:true,liveDemo:true,restaurantDemo:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:');drop=[False];calls=[];fail_image=[False];fail_read=[False]
  def bridge(path,method,headers,data):
   if fail_read[0] and method=='GET' and path.startswith('/customer-api/orders/'):return {'status':503,'body':'{"code":"UNAVAILABLE"}'}
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data.encode() if data else None),timeout=10)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();r.close();calls.append((path,method,data,status))
   if drop[0] and method=='POST' and status==200:drop[0]=False;return {'drop':True}
   return {'status':status,'body':body}
  c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text());login=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**c['actors']['owner']}));assert login['status']==200;auth={'Authorization':'Bearer '+json.loads(login['body'])['token'],'Content-Type':'application/json'}
  raw=base64.b64encode((ROOT/'tests/fixtures/ea23-food-photo.jpg').read_bytes()).decode();photo=bridge('/beta-api/product-images','POST',auth,json.dumps({'mode':'original','base64':raw}));assert photo['status']==201;key=json.loads(photo['body'])['originalKey'];cat='/api/v1/catalog/'+c['tenantId']+'/outlets/'+c['outletId'];current=json.loads(bridge(cat,'GET',auth,None)['body']);current['catalog']['items']= [dict(x,imageKey=key) if x['id']=='rice' else x for x in current['catalog']['items']];assert bridge(cat,'PUT',auth,json.dumps({'expectedVersion':current['version'],'catalog':current['catalog']}))['status']==200
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('__http',bridge);page.expose_function('__uuid',lambda:str(uuid.uuid4()));page.evaluate('window.__store={}');
   # Actual local HTTP asset bytes passed into Chromium as data URLs because direct localhost navigation is blocked in this environment.
   paths=['rice.webp','tea.webp','noodles.webp','orange.webp','satay.webp','geprek.webp','coffee.webp','banana.webp',key+'.webp','food-placeholder.svg','drink-placeholder.svg','generic-placeholder.svg'];assets={}
   for name in paths:
    path='/customer-assets/images/'+name
    with urllib.request.urlopen(base+path,timeout=5) as r:assets[path]='data:'+r.headers['Content-Type'].split(';')[0]+';base64,'+base64.b64encode(r.read()).decode()
   html=(ROOT/'apps/unified-lab/customer.html').read_text().replace('<script type="module" src="/customer-assets/app.js"></script>','').replace('<link rel="stylesheet" href="/customer-assets/style.css">','<style>'+(ROOT/'apps/unified-lab/customer.css').read_text()+'</style>');source=(ROOT/'apps/unified-lab/customer.js').read_text()
   html=html.replace('/customer-assets/images/rice.webp',assets['/customer-assets/images/rice.webp']);page.set_content(html);page.evaluate("""(assets)=>{Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);if(r.drop)throw Error('LOST_RESPONSE');return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};crypto.randomUUID=()=>window.__uuidValue;const prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(v){prop.set.call(this,window.__failPhoto&&v.includes('/original-')?'data:image/webp;base64,AAAA':assets[v]??v)}})}""",assets);page.evaluate('async()=>window.__uuidValue=await window.__uuid()');page.add_script_tag(content='(()=>{'+source+'})()');page.get_by_role('heading',name='Nasi Goreng',exact=True).wait_for()
   page.wait_for_function("document.querySelector('[data-item-id=rice] .item-media img').naturalWidth>0");assert page.locator('.item').count()==14;page.get_by_label('Minuman',exact=True).focus();page.get_by_label('Minuman',exact=True).press('Enter');assert page.get_by_label('Minuman',exact=True).evaluate('el=>document.activeElement===el');assert page.locator('.item').count()==5;page.locator('#clear-menu-filter').click();assert page.locator('.item').count()==14;assert page.locator('#clear-menu-filter').is_hidden();print('PASS EA44 keyboard focus and reset',flush=True);assert page.locator('.ea25-item-category').count()==14;assert page.locator('.category-tab').first.evaluate("e=>getComputedStyle(e).flexShrink==='0'");assert page.locator('.item-media[data-photo=true]').count()==1;assert page.locator('.item-media[data-photo=true] img').evaluate('(e)=>getComputedStyle(e).objectFit')=='contain';assert page.locator('.item-media[data-placeholder=true]').count()==6;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path=str(OUT/'customer_mixed_mobile.png'));page.set_viewport_size({'width':1440,'height':960});page.screenshot(path=str(OUT/'customer_mixed_desktop.png'));print('PASS customer mixed photo, artwork, placeholder and responsive layout',flush=True)
   b.close();print("PASS final CSS visual smoke",flush=True)
 finally:
  server.terminate();server.wait(timeout=10)
