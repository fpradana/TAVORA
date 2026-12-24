from pathlib import Path
import subprocess,tempfile,urllib.request,urllib.error,json,base64,uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'docs/qa_ea160/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,clean:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:');drop=[False];calls=[];fail_image=[False];fail_read=[False];fail_menu=[True]
  def bridge(path,method,headers,data):
   if fail_menu[0] and method=='GET' and path=='/customer-api/menu':return {'status':503,'body':'{"code":"UNAVAILABLE"}'}
   if fail_read[0] and method=='GET' and path.startswith('/customer-api/orders/'):return {'status':503,'body':'{"code":"UNAVAILABLE"}'}
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers,data=data.encode() if data else None),timeout=10)
   except urllib.error.HTTPError as e:r=e
   status=r.status;body=r.read().decode();r.close();calls.append((path,method,data,status))
   if drop[0] and method=='POST' and status==200:drop[0]=False;return {'drop':True}
   return {'status':status,'body':body}
  c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text());fail_menu[0]=False
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('__http',bridge);page.evaluate('window.__store={}');
   html=(ROOT/'apps/unified-lab/customer.html').read_text().replace('<script type="module" src="/customer-assets/app.js"></script>','').replace('<link rel="stylesheet" href="/customer-assets/style.css">','<style>'+(ROOT/'apps/unified-lab/customer.css').read_text()+'</style>');source=(ROOT/'apps/unified-lab/customer.js').read_text()
   assets={}
   for name in ['generic-placeholder.svg','food-placeholder.svg','drink-placeholder.svg']:
    path='/customer-assets/images/'+name
    with urllib.request.urlopen(base+path,timeout=5) as r:assets[path]='data:'+r.headers['Content-Type'].split(';')[0]+';base64,'+base64.b64encode(r.read()).decode()
   page.set_content(html);page.evaluate("""(assets)=>{const prop=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(v){prop.set.call(this,assets[v]??v)}});Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v}});window.fetch=async(url,o={})=>{const r=await window.__http(url,o.method??'GET',o.headers??{},o.body??null);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}};}""",assets);page.add_script_tag(content='(()=>{'+source+'})()');page.get_by_text('Menu belum tersedia',exact=True).wait_for();m=json.loads(bridge('/customer-api/menu','GET',{},None)['body']);assert m['profile']=='CLEAN';assert page.locator('a.brand strong').inner_text()==m['branding']['outletName'];assert page.locator('.ea17-welcome-art').is_hidden();assert page.locator('#menu-mode').is_visible();assert page.locator('.header-cart').is_hidden();assert page.locator('#cart-home').is_hidden();assert page.locator('#send').is_disabled();assert page.locator('.item').count()==0;assert 'Menu demo' not in page.locator('footer').inner_text();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path=str(OUT/'clean_customer_mobile.png'),full_page=True);print('PASS clean customer profile actual outlet, no demo hero, empty menu and read-only mode',flush=True)
   # Publish a real synthetic catalog item without photo; browser refresh must show item, no demo hero.
   a=c['actors']['owner'];login=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**a}));assert login['status']==200;auth={'Authorization':'Bearer '+json.loads(login['body'])['token'],'Content-Type':'application/json'};cat='/api/v1/catalog/'+c['tenantId']+'/outlets/'+c['outletId'];current=json.loads(bridge(cat,'GET',auth,None)['body']);current['catalog']['categories']=[{'id':'food','name':'Makanan','active':True,'parentId':None}];res=bridge(cat,'PUT',auth,json.dumps({'expectedVersion':current['version'],'catalog':current['catalog']}));assert res['status']==200,res;v=json.loads(res['body'])['version'];imp=bridge('/api/v1/admin/'+c['tenantId']+'/catalog-import-preview','POST',auth,json.dumps({'expectedVersion':v,'csv':'id,sku,name,categoryId,price,active\ndish,DISH1,Hidangan baru,food,25000,true'}));assert imp['status']==200,imp;pre=json.loads(imp['body']);res=bridge(cat,'PUT',auth,json.dumps({'expectedVersion':pre['version'],'catalog':pre['catalog']}));assert res['status']==200,res
   page.evaluate('window.__tavoraCustomerPoll&&clearInterval(window.__tavoraCustomerPoll)');page.set_content(html);page.add_script_tag(content='(()=>{'+source+'})()');page.get_by_role('heading',name='Hidangan baru').wait_for();assert page.locator('.ea17-welcome-art').is_hidden();assert page.locator('.item .add').is_hidden();assert page.locator('.header-cart').is_hidden();page.wait_for_function("document.querySelector('.item-media img').naturalWidth>0");assert page.locator('#send').is_disabled();page.screenshot(path=str(OUT/'clean_browse_menu.png'),full_page=True);assert not errors,errors;print('PASS populated clean browse-only catalog, no demo image or order action',flush=True);b.close()
 finally:
  server.terminate();server.wait(timeout=10)
