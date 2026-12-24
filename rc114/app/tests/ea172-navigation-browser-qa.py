"""Real document navigation and assets via a network proxy route to the synthetic backend.
No injected app code or mocked storage. Session credentials are seeded via browser storage.
"""
from pathlib import Path
import json, subprocess, tempfile, urllib.request, urllib.error, os, time
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea172/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea172-browser-') as d:
 code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,premiumDemo:true,liveDemo:true});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:');c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text()); measurements=[]
  def request(path,method='GET',headers=None,data=None):
   try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=headers or {},data=data),timeout=15)
   except urllib.error.HTTPError as e:r=e
   with r:return r.status,dict(r.headers.items()),r.read()
  def login(role):
   a=c['actors'][role];status,_,b=request('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({'outletId':c['outletId'],**a}).encode());assert status==200;return {'tenantId':c['tenantId'],'outletId':c['outletId'],'token':json.loads(b)['token'],**({'deviceId':a['deviceId']} if 'deviceId' in a else {})}
  owner=login('owner');cash=login('CASH');kit=login('KIT');wait=login('WAIT')
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);ctx=browser.new_context(viewport={'width':1440,'height':960});errors=[]
   def proxy(route):
    req=route.request;url=req.url;h={k:v for k,v in req.headers.items() if k in ('authorization','content-type','accept')};status,headers,body=request(url.split('127.0.0.1:43172',1)[1],req.method,h,req.post_data_buffer);headers={k:v for k,v in headers.items() if k.lower() not in ('connection','transfer-encoding','content-length','content-encoding','keep-alive')};route.fulfill(status=status,headers=headers,body=body)
   ctx.route('http://127.0.0.1:43172/**',proxy)
   ctx.add_init_script("window.__motion=[];addEventListener('pagereveal',e=>{window.__motion.push(!!e.viewTransition)});addEventListener('pageswap',e=>{if(e.viewTransition)sessionStorage.setItem('ea172-swap','yes')});")
   p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(12000);host='http://127.0.0.1:43172'
   p.goto(host+'/beta');p.evaluate('s=>sessionStorage.setItem("tavora.owner.lab.v1",JSON.stringify(s))',owner)
   def load(path):
    t=time.perf_counter();p.goto(host+path,wait_until='domcontentloaded');p.locator('#main.ea166-ready').wait_for();p.wait_for_timeout(450);measurements.append({'route':path,'ready_plus_450ms':round((time.perf_counter()-t)*1000)});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),path
   def shot(name):p.screenshot(path=str(OUT/(name+'.png')),full_page=False)
   load('/owner');shot('dashboard_desktop');load('/owner/journal');p.locator('.table-scroll').first.wait_for();shot('journal_desktop');
   sort=p.locator('.sort-head').first;sort.click();assert sort.locator('..').get_attribute('aria-sort')=='ascending';sort.click();assert sort.locator('..').get_attribute('aria-sort')=='descending';p.get_by_role('button',name='Reset filter').first.click();assert sort.locator('..').get_attribute('aria-sort') is None
   p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(250);sc=p.locator('.table-scroll.ea172-overflow').first;sc.wait_for();assert sc.get_attribute('tabindex')=='0' and sc.get_attribute('role')=='region';sc.focus();sc.press('ArrowRight');p.wait_for_timeout(300);assert sc.evaluate('e=>e.scrollLeft')>0;assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');shot('journal_mobile');print('PASS sortable table and horizontal keyboard access at 390px',flush=True)
   p.set_viewport_size({'width':1440,'height':960});p.locator('nav a[href="/owner/finance"]').click();p.wait_for_url('**/owner/finance');p.locator('#main.ea166-ready').wait_for();p.wait_for_timeout(500);motion=p.evaluate('({supported:typeof CSSViewTransitionRule!=="undefined",reveal:window.__motion,swap:sessionStorage.getItem("ea172-swap"),rules:[...document.styleSheets].flatMap(s=>[...s.cssRules]).filter(r=>r.cssText.startsWith("@view-transition")).map(r=>r.cssText)})');print('MOTION '+json.dumps(motion),flush=True);assert motion['supported'] and motion['swap']=='yes' and True in motion['reveal'],motion;shot('finance_desktop');p.emulate_media(reduced_motion='reduce');p.evaluate('sessionStorage.removeItem("ea172-swap")');p.locator('nav a[href="/owner/journal"]').click();p.wait_for_url('**/owner/journal');p.locator('#main.ea166-ready').wait_for();assert p.locator('#main>.heading').evaluate('e=>getComputedStyle(e).animationName')=='none';assert p.evaluate('sessionStorage.getItem("ea172-swap")') is None;print('PASS actual cross-document navigation, motion and reduced motion',flush=True)
   p.emulate_media(reduced_motion='no-preference');p.evaluate('s=>sessionStorage.setItem("tavora.ops.session.v1",JSON.stringify(s))',cash);load('/ops/cashier');shot('cashier_desktop');p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');shot('cashier_mobile');p.set_viewport_size({'width':1024,'height':768});load('/ops/cashier/new');shot('cashier_order_tablet');print('PASS cashier desktop mobile and ordering tablet width',flush=True)
   p.evaluate('s=>sessionStorage.setItem("tavora.ops.session.v1",JSON.stringify(s))',wait);load('/ops/waiter/new');shot('waiter_tablet');p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');shot('waiter_mobile');p.set_viewport_size({'width':1440,'height':960});p.evaluate('s=>sessionStorage.setItem("tavora.ops.session.v1",JSON.stringify(s))',kit);load('/ops/kitchen');shot('kitchen_desktop');p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');shot('kitchen_mobile');print('PASS waiter and KDS responsive layout',flush=True)
   assert not errors,errors;print('TIMINGS '+json.dumps(measurements),flush=True);(OUT.parent/'navigation-timings.json').write_text(json.dumps({'scope':'proxied local synthetic backend; elapsed includes fixed 450ms screenshot settle; one run per route, not production benchmark','measurements':measurements},indent=2)+'\n');browser.close()
 finally:
  server.terminate();server.wait(timeout=10)
