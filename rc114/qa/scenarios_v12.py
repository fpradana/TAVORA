"""Direct browser scenarios against isolated EA312 FIX1 synthetic data."""
import argparse, json, os, queue, re, subprocess, sys, threading, time, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

GROUPS={
 'shift':['S01-shift-open','S02-shift-close'],
 'workflow':['W01-customer-cart','W02-customer-submit','W03-cashier-accept','W04-kitchen-prepare','W05-kitchen-ready','W06-waiter-serve','W07-underpayment','W08-cashier-settle','W09-customer-paid-reload'],
 'negative':['N01-owner-empty','N02-customer-capacity','N03-waiter-empty','N04-waiter-capacity','N05-cash-denied','N06-waiter-denied','N07-kitchen-denied'],
 'recovery':['R01-owner-read-outage','R02-owner-retry','R03-waiter-poll-filter','R04-kitchen-poll-filter','R05-receipt-poll-filter','R06-waiter-lost-response','R07-outlet-stale-write'],
 'management':['M01-stock-search','M02-finance','M03-journal-drawer','M04-invoice-filter','M05-invoice-detail','M06-buyer-purchase-scope'],
 'visual':['V01-landing','V02-customer','V03-owner-catalog','V04-cashier','V05-kitchen','V06-reduced-motion']}
CODE="""import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0,restaurantDemo:true,premiumDemo:true,liveDemo:true,demoLogin:false});console.log('QA_READY '+rt.base);let closing=false;async function stop(){if(closing)return;closing=true;await rt.close();process.exit(0)};process.stdin.resume();process.stdin.once('end',stop);process.once('SIGTERM',stop);"""
class Blocked(Exception): pass
class CheckFailed(AssertionError): pass
def require(ok,code):
 if not ok:raise CheckFailed(code)
def safe_error(e):
 if isinstance(e,CheckFailed):return str(e) if re.fullmatch(r'[A-Z0-9_]+',str(e)) else 'CHECK_FAILED'
 msg=str(e).lower()
 for term,label in [('execution context was destroyed','NAVIGATION_CONTEXT_CHANGED'),('strict mode violation','AMBIGUOUS_LOCATOR'),('target page, context or browser has been closed','BROWSER_CLOSED'),('element is not attached','DETACHED_ELEMENT'),('not connected to a document','DETACHED_ELEMENT'),('not a <select>','NOT_SELECT'),('did not find some options','OPTION_NOT_FOUND'),('net::err','NAVIGATION_NETWORK_ERROR'),('timeout','TIMEOUT')]:
  if term in msg:return label
 return type(e).__name__

class QA:
 def __init__(self,root,out,group):
  self.root=root;self.out=out;self.group=group;self.rows=[];self.pages=[];self.server=None;self.browser=None;self.stage='startup';self.data=root.parent/'isolated-runtime'/group;self.data.parent.mkdir(parents=True,exist_ok=True)
 def write(self):
  tmp=self.out/'summary.tmp';tmp.write_text(json.dumps({'group':self.group,'independent_uat':'NOT_RUN','results':self.rows},indent=2),encoding='utf-8');tmp.replace(self.out/'summary.json')
 def record(self,id,status,detail,shot=''):
  self.rows.append(dict(id=id,status=status,detail=detail,evidence=shot));self.write();print(f'{id}: {status} | {detail}',flush=True)
 def capture(self,p,id):
  # Evidence capture is read-only. Never retry a scenario or its mutation.
  # Wait for the actual document and avoid capturing login credentials.
  shot=id+'.png'; target=self.out/shot
  for attempt in range(3):
   self.stage='capture screenshot attempt '+str(attempt+1)
   try:
    p.wait_for_load_state('domcontentloaded',timeout=10000)
    expect(p.locator('input[type=password]')).to_have_count(0,timeout=10000)
    p.screenshot(path=str(target),full_page=False,mask=[p.locator('input'),p.locator('textarea')],timeout=10000)
    return shot
   except Exception as e:
    target.unlink(missing_ok=True)
    if attempt==2 or safe_error(e) not in ('NAVIGATION_CONTEXT_CHANGED','DETACHED_ELEMENT','TIMEOUT'):raise
  raise CheckFailed('EVIDENCE_CAPTURE_FAILED')
 def case(self,id,fn,p=None,requires=True):
  if not requires:self.record(id,'BLOCKED','Prerequisite failed');return False
  self.stage='assertions';self.http=None;print(id+' START',flush=True)
  try:
   fn()
  except Exception as e:
   detail=safe_error(e)+' at '+self.stage+(' | HTTP '+str(self.http) if self.http is not None else '')
   shot=''
   try:
    if p and not p.is_closed() and p.locator('main.ea166-ready').is_visible() and p.locator('input[type=password]').count()==0:
     shot=id+'-FAIL.png';p.screenshot(path=str(self.out/shot),full_page=False,mask=[p.locator('input'),p.locator('textarea')],timeout=5000)
   except Exception:shot=''
   self.record(id,'BLOCKED' if isinstance(e,Blocked) else 'FAIL',detail,shot);return False
  assertion_stage=self.stage
  try:shot=self.capture(p,id) if p else ''
  except Exception as e:
   self.record(id,'BLOCKED','Assertions passed; evidence unavailable: '+safe_error(e)+' at '+self.stage)
   return True # prerequisites were validated; do not block downstream transactions for evidence alone
  self.record(id,'PASS','Direct browser assertions verified'+('; '+assertion_stage if assertion_stage!='assertions' else ''),shot);return True
 def open(self,pw):
  self.server=subprocess.Popen(['node','--input-type=module','-e',CODE.replace('restaurantDemo:true,premiumDemo:true,liveDemo:true','restaurantDemo:false,premiumDemo:false,liveDemo:false') if self.group=='shift' else CODE,str(self.data)],cwd=self.root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  q=queue.Queue()
  def consume():
   for line in self.server.stdout:
    if line.startswith('QA_READY '):q.put(line.strip().split(' ',1)[1])
  threading.Thread(target=consume,daemon=True).start()
  try:self.base=q.get(timeout=90)
  except queue.Empty:raise Blocked('server startup')
  assert re.fullmatch(r'http://127\.0\.0\.1:\d+',self.base)
  self.c=json.loads((self.data/'OPS_DEMO_LOCAL.json').read_text(encoding='utf-8'));self.tokens={}
  launch={'headless':True,'args':['--no-proxy-server']}
  if os.getenv('CHROMIUM_PATH'):launch['executable_path']=os.environ['CHROMIUM_PATH']
  elif os.name=='nt':launch['channel']='msedge'
  elif Path('/usr/bin/chromium').exists():launch['executable_path']='/usr/bin/chromium';launch['args']+=['--no-sandbox','--disable-dev-shm-usage']
  try:self.browser=pw.chromium.launch(**launch)
  except Exception:
   try:self.browser=pw.chromium.launch(headless=True,args=['--no-proxy-server'])
   except Exception:raise Blocked('browser launch')
  p=self.page();self.stage='direct localhost probe'
  try:self.visit(p,'/beta')
  except Exception:raise Blocked('direct browser navigation unavailable')
  finally:p.context.close()
 def page(self,width=1440):
  c=self.browser.new_context(viewport={'width':width,'height':960},accept_downloads=True);p=c.new_page();p.set_default_timeout(10000);self.pages.append(p);return p
 def visit(self,p,path):
  self.stage='navigate '+path.split('?')[0].split('/')[:2][-1];assert path.startswith('/') and not path.startswith('//');r=p.goto(self.base+path,wait_until='domcontentloaded',timeout=15000);assert r and r.status==200
 def login(self,p,role,path):
  self.stage='login '+role;self.visit(p,path);p.bring_to_front();self.stage='login form '+role;a=self.c['actors'][role]
  if path.startswith('/owner'):
   form=p.locator('form.form').filter(has=p.locator('#field-username'))
   for k,v in [('tenantId',self.c['tenantId']),('outletId',self.c['outletId']),('username',a['username']),('password',a['password'])]:form.locator('#field-'+k).fill(v)
  else:
   form=p.locator('form').filter(has=p.locator('#f-username'))
   for k,v in [('tenant',self.c['tenantId']),('outlet',self.c['outletId']),('username',a['username']),('password',a['password']),('device',a['deviceId']),('secret',a['deviceSecret'])]:form.locator('#f-'+k).fill(v)
  self.stage='login API '+role
  with p.expect_response(lambda r:r.request.method=='POST' and '/api/v1/identity/' in r.url and r.url.endswith('/login'),timeout=20000) as response:form.get_by_role('button',name='Masuk',exact=True).click()
  self.http=response.value.status;require(self.http==200,'LOGIN_HTTP_NOT_200');self.stage='authenticated shell '+role
  expect(p.locator('.shell main.ea166-ready' if path.startswith('/owner') else 'main.ea166-ready')).to_be_visible(timeout=25000)
  expect(p.locator('#field-password' if path.startswith('/owner') else '#f-password')).to_have_count(0)
  if not path.startswith('/owner'):expect(p.locator('.opsbar')).to_be_visible()
  self.http=None
 def ready(self,p,path):self.visit(p,path);expect(p.locator('main.ea166-ready')).to_be_visible(timeout=25000)
 def api(self,role,mod,action,body=None):
  # Used as read-only witness except explicitly labeled synthetic fixture creation.
  def http(path,body,token=None):
   h={'Content-Type':'application/json'}
   if token:h['Authorization']='Bearer '+token
   with urllib.request.urlopen(urllib.request.Request(self.base+path,data=json.dumps(body).encode() if body is not None else None,headers=h),timeout=12) as r:return json.load(r)
  if role not in self.tokens:self.tokens[role]=http('/api/v1/identity/'+self.c['tenantId']+'/login',{'outletId':self.c['outletId'],**self.c['actors'][role]})['token']
  return http('/api/v1/'+mod+'/'+self.c['tenantId']+'/'+action,body,self.tokens[role])
 def ack(self,p,button,endpoint):
  self.stage='submit '+endpoint
  with p.expect_response(lambda r:r.request.method=='POST' and r.url.endswith(endpoint),timeout=20000) as res:button.click()
  self.http=res.value.status;require(self.http==200,'COMMAND_HTTP_NOT_200');self.stage='command payload '+endpoint;payload=res.value.json()
  self.stage='command acknowledgement '+endpoint;expect(p.get_by_text('Server telah mengonfirmasi operasi.',exact=True)).to_be_visible(timeout=25000)
  self.stage='return navigation from recovery '+endpoint
  # Both recovery and destination contain main.ea166-ready. Wait for the
  # actual top-level navigation before inspecting the new document.
  recovery_url=self.base+'/ops/recovery'
  p.wait_for_url(recovery_url,wait_until='domcontentloaded',timeout=20000)
  with p.expect_navigation(url=re.compile(re.escape(self.base)+r'/ops/(?!recovery(?:[/?#]|$)).+'),wait_until='domcontentloaded',timeout=25000):
   p.get_by_role('button',name='Konfirmasi dan kembali',exact=True).click()
  self.stage='destination ready '+endpoint
  expect(p.locator('main.ea166-ready')).to_be_visible(timeout=25000)
  expect(p.get_by_role('heading',name='Pemulihan operasi',exact=True)).to_have_count(0)
  require(p.url.startswith(self.base+'/ops/') and p.url!=recovery_url,'RECOVERY_RETURN_NOT_COMPLETED')
  self.http=None
  return payload
 def show_cart(self,p):
  if not p.locator('#cart').is_visible():p.locator('#jump').click()
  expect(p.locator('#cart')).to_be_visible()
 def customer_cart(self,p):
  self.visit(p,'/customer');expect(p.locator('.item').first).to_be_visible(timeout=20000);p.locator('[data-item-id=rice] .add').click();p.locator('.detail-add').click();self.show_cart(p);expect(p.locator('#count')).to_have_text('1 item');p.locator('.cart-line .step button').last.click();expect(p.locator('#count')).to_have_text('2 item');p.locator('.cart-line .step button').first.click();expect(p.locator('#count')).to_have_text('1 item')
 def shift(self):
  p=self.page();state={}
  def opening():
   self.login(p,'CASH','/ops/shifts');assert not any(x['status']!='CLOSED' for x in self.api('CASH','shifts','list')['shifts']);p.get_by_role('link',name='Buka shift').click();expect(p.locator('#f-opening')).to_be_visible();p.locator('#f-opening').fill('50000');self.ack(p,p.get_by_role('button',name='Buka shift',exact=True),'/open');r=self.api('CASH','shifts','list');a=next(x for x in r['shifts'] if x['status']=='OPEN');assert a['opening']==50000;state['id']=a['id']
  a=self.case('S01-shift-open',opening,p)
  def closing():
   self.ready(p,'/ops/shifts');p.get_by_role('link',name='Hitung dan tutup shift').click();expect(p.locator('#f-counted')).to_be_visible();r=next(x for x in self.api('CASH','shifts','list')['shifts'] if x['id']==state['id']);p.locator('#f-counted').fill(str(r['expected']));self.ack(p,p.get_by_role('button',name='Ajukan penutupan'),'/close');a=next(x for x in self.api('CASH','shifts','list')['shifts'] if x['id']==state['id']);assert a['status']=='CLOSED' and a['closing']['variance']==0
  self.case('S02-shift-close',closing,p,a)
 def workflow(self):
  p=self.page(390);cash=self.page();kit=self.page();wait=self.page();state={}
  a=self.case('W01-customer-cart',lambda:self.customer_cart(p),p)
  def send():
   self.stage='submit customer order';self.show_cart(p);p.locator('#table').select_option('t6');p.locator('#guests').fill('1')
   with p.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/customer-api/orders'),timeout=20000) as res:p.locator('#send').click()
   assert res.value.status==200 or res.value.status==201;expect(p.get_by_role('heading',name='Menunggu konfirmasi kasir')).to_be_visible(timeout=20000)
   state['request']=p.evaluate("JSON.parse(sessionStorage.getItem('tavora.customer.ea02')).receipt.id");assert state['request']
  a=self.case('W02-customer-submit',send,p,a)
  def accept():
   self.login(cash,'CASH','/ops/cashier');req=next(x for x in self.api('CASH','waiter','requests') if x['id']==state['request']);state['table']=req['tableName'];cash.get_by_label('Cari permintaan kasir').fill(state['request']);card=cash.locator('.cashier-inbox .panel').filter(has=cash.get_by_role('heading',name=state['table'],exact=True));assert card.count()==1
   self.ack(cash,card.get_by_role('button',name='Terima pesanan',exact=True),'/accept');orders=self.api('CASH','shared','orders')['orders'];matches=[x for x in orders if x['tableId']==req['tableId']];assert len(matches)==1;state['order']=matches[0]['id'];expect(p.get_by_role('heading',name='Pesanan diterima',exact=True)).to_be_visible(timeout=25000)
  a=self.case('W03-cashier-accept',accept,cash,a)
  def tickets(role,pg,status,nextstatus,button,path):
   self.stage='ticket transition '+nextstatus;ts=[t for t in self.api(role,'kitchen','tickets')['tickets'] if t['orderId']==state['order'] and t['status']==status];assert ts
   for t in ts:
    self.ready(pg,path);pg.bring_to_front();card=pg.locator('.ea15-ticket').filter(has_text=t['id'][:8]);expect(card).to_have_count(1);self.ack(pg,card.get_by_role('button',name=button,exact=True),'/transition')
    self.stage='verify returned ticket UI '+nextstatus
    expect(pg).to_have_url(self.base+path)
    if nextstatus=='PREPARING':expect(card.locator('[data-status=PREPARING]')).to_be_visible()
    else:expect(card).to_have_count(0)
   self.stage='verify transition persistence via API '+nextstatus
   current=self.api(role,'kitchen','tickets')['tickets']
   if nextstatus=='SERVED':
    # The active queue intentionally excludes served tickets. Verify the detail,
    # immutable history and removal from the active queue, not just HTTP success.
    for t in ts:
     detail=self.api(role,'kitchen','tickets/'+t['id'])
     require(detail['id']==t['id'] and detail['orderId']==state['order'],'WRONG_TICKET_DETAIL')
     require(detail['status']=='SERVED' and detail['version']==t['version']+1,'SERVED_STATUS_NOT_PERSISTED')
     require(bool(detail['history']) and detail['history'][-1]['action']=='SERVED' and detail['history'][-1]['version']==detail['version'],'SERVED_HISTORY_NOT_PERSISTED')
     require(not any(x['id']==t['id'] for x in current),'SERVED_TICKET_STILL_ACTIVE')
    require(not any(x['orderId']==state['order'] for x in current),'ORDER_HAS_ACTIVE_TICKETS')
   else:require(all(any(x['id']==t['id'] and x['status']==nextstatus and x['version']==t['version']+1 for x in current) for t in ts),'ACTIVE_TRANSITION_NOT_PERSISTED')
  def prepare():self.login(kit,'KIT','/ops/kitchen');tickets('KIT',kit,'QUEUED','PREPARING','Mulai memasak','/ops/kitchen')
  a=self.case('W04-kitchen-prepare',prepare,kit,a)
  a=self.case('W05-kitchen-ready',lambda:tickets('KIT',kit,'PREPARING','READY','Siap disajikan','/ops/kitchen'),kit,a)
  def serve():self.login(wait,'WAIT','/ops/service');tickets('WAIT',wait,'READY','SERVED','Tandai disajikan','/ops/service')
  a=self.case('W06-waiter-serve',serve,wait,a)
  def underpay():
   self.ready(cash,'/ops/cashier/'+state['order']);expect(cash.locator('#f-received')).to_be_visible();cash.locator('#f-received').fill('1');expect(cash.locator('.ea11-payment-form button[type=submit]')).to_be_disabled();expect(cash.locator('.ea11-tender-status')).to_contain_text('Kurang');cash.get_by_role('button',name='Uang pas').click();expect(cash.locator('.ea11-payment-form button[type=submit]')).to_be_enabled()
  a=self.case('W07-underpayment',underpay,cash,a)
  def settle():
   result=self.ack(cash,cash.locator('.ea11-payment-form button[type=submit]'),'/settle')
   self.stage='verify settlement receipt';receipts=self.api('CASH','shared','receipts')['receipts'];matches=[x for x in receipts if x['orderId']==state['order']];require(len(matches)==1,'EXPECTED_ONE_SETTLEMENT_RECEIPT')
   self.stage='customer paid status';p.bring_to_front();expect(p.get_by_role('heading',name='Sudah dibayar')).to_be_visible(timeout=25000)
  a=self.case('W08-cashier-settle',settle,cash,a)
  def reload_paid():
   p.reload(wait_until='domcontentloaded');expect(p.get_by_role('heading',name='Sudah dibayar')).to_be_visible(timeout=25000);assert p.evaluate("JSON.parse(sessionStorage.getItem('tavora.customer.ea02')).receipt.id")==state['request'];expect(p.locator('.order-progress [aria-current=step]')).to_have_text('Lunas')
  self.case('W09-customer-paid-reload',reload_paid,p,a)
 def negative(self):
  p=self.page();customer=self.page(390);wait=self.page()
  def owner_empty():
   self.visit(p,'/owner');f=p.locator('form.form').filter(has=p.locator('#field-username'));f.get_by_role('button',name='Masuk',exact=True).click();expect(f.locator('[aria-invalid=true]')).to_have_count(4)
  self.case('N01-owner-empty',owner_empty)
  def capacity():
   self.customer_cart(customer);self.show_cart(customer);customer.locator('#table').select_option('t6');g=customer.locator('#guests');g.fill(str(int(g.get_attribute('max'))+1));expect(g).to_have_attribute('aria-invalid','true');g.fill('1');expect(g).not_to_have_attribute('aria-invalid','true')
  self.case('N02-customer-capacity',capacity,customer)
  def waiter_empty():
   self.login(wait,'WAIT','/ops/waiter/new');wait.get_by_role('button',name='Kirim ke kasir').click();expect(wait.locator('[aria-invalid=true]').first).to_be_visible()
  a=self.case('N03-waiter-empty',waiter_empty,wait)
  def waiter_capacity():
   self.ready(wait,'/ops/waiter/new');wait.locator('.table-choice').first.click();g=wait.locator('#f-guests');g.fill(str(int(g.get_attribute('max'))+1));expect(g).to_have_attribute('aria-invalid','true');g.fill('1');expect(g).not_to_have_attribute('aria-invalid','true')
  self.case('N04-waiter-capacity',waiter_capacity,wait,a)
  for role,path,id,start in [('CASH','/ops/kitchen','N05-cash-denied','/ops/receipts'),('WAIT','/ops/shifts','N06-waiter-denied','/ops/waiter'),('KIT','/ops/shifts','N07-kitchen-denied','/ops/kitchen')]:
   pg=self.page()
   def denied():self.login(pg,role,start);self.ready(pg,path);expect(pg.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible()
   self.case(id,denied,pg)
 def recovery(self):
  p=self.page();pattern='**/api/v1/growth/*/members';handler=lambda route:route.fulfill(status=503,content_type='application/json',body='{"code":"UNAVAILABLE"}')
  def outage():self.login(p,'owner','/owner');p.route(pattern,handler);self.ready(p,'/owner/members');expect(p.get_by_role('button',name='Coba lagi')).to_be_visible();expect(p.get_by_role('heading',name='Membership')).to_be_visible()
  a=self.case('R01-owner-read-outage',outage,p)
  def retry():p.unroute(pattern,handler);p.get_by_role('button',name='Coba lagi').click();expect(p.get_by_label('Cari data')).to_be_visible()
  self.case('R02-owner-retry',retry,p,a)
  p.context.close()
  for role,path,id,search,selector,value in [('WAIT','/ops/waiter','R03-waiter-poll-filter','Cari permintaan waiter','Status permintaan waiter','REQUESTED'),('KIT','/ops/kitchen','R04-kitchen-poll-filter','Cari tiket dapur','Usia tiket','30'),('CASH','/ops/receipts','R05-receipt-poll-filter','Cari struk','Urutkan struk','high')]:
   pg=self.page()
   def poll():
    self.login(pg,role,path);pg.bring_to_front();self.stage='poll controls '+role
    sel=pg.get_by_label(selector,exact=True);q=pg.get_by_label(search,exact=True);indicator=pg.locator('.ops-live')
    expect(sel).to_be_visible();expect(q).to_be_visible();expect(indicator).to_be_visible()
    self.stage='set filter '+role;sel.select_option(value);expect(sel).to_have_value(value)
    self.stage='set search and focus '+role;q.fill('notfoundzz');q.focus();expect(q).to_be_focused();expect(q).to_have_value('notfoundzz')
    # Require a fresh actual polling tick AFTER the filter/search are set. Locator
    # assertions auto-retry through DOM replacements, unlike stale element handles.
    self.stage='wait for fresh polling tick '+role;before=indicator.inner_text();expect(indicator).not_to_have_text(before,timeout=20000);expect(indicator).to_have_text(re.compile(r'^Data diperiksa '),timeout=20000)
    self.stage='verify filters and focus after polling '+role;expect(q).to_have_value('notfoundzz');expect(sel).to_have_value(value);expect(q).to_be_focused()
   self.case(id,poll,pg)
   pg.context.close()
  pg=self.page()
  def lost_response():
   self.login(pg,'WAIT','/ops/waiter/new');before={x['id'] for x in self.api('WAIT','waiter','requests')};pg.locator('.table-choice').first.click();pg.get_by_role('button',name='Pilih Es Teh',exact=True).click();url='**/api/v1/waiter/*/requests';seen=[]
   def lose(route):
    if route.request.method!='POST':route.continue_();return
    response=route.fetch(timeout=12000);seen.append(response.status);route.abort('failed')
   pg.route(url,lose);self.stage='lost response after actual server write';pg.get_by_role('button',name='Kirim ke kasir').click();expect(pg.get_by_role('heading',name='Pemulihan operasi')).to_be_visible(timeout=20000);expect(pg.get_by_role('button',name='Kirim ulang command yang sama',exact=True)).to_be_visible(timeout=20000);assert seen==[200];pg.unroute(url,lose);pg.reload(wait_until='domcontentloaded');expect(pg.get_by_role('heading',name='Pemulihan operasi')).to_be_visible();self.stage='replay stored command';pg.get_by_role('button',name='Kirim ulang command yang sama',exact=True).click();expect(pg.get_by_text('Server telah mengonfirmasi operasi.',exact=True)).to_be_visible(timeout=20000);pg.get_by_role('button',name='Konfirmasi dan kembali').click();expect(pg.locator('main.ea166-ready')).to_be_visible();after={x['id'] for x in self.api('WAIT','waiter','requests')};assert len(after-before)==1
  self.case('R06-waiter-lost-response',lost_response,pg)
  p1=self.page();p2=self.page()
  def stale():
   self.login(p1,'owner','/owner/outlet');self.login(p2,'owner','/owner/outlet');f1=p1.get_by_label('Nama restoran');f2=p2.get_by_label('Nama restoran');expect(f1).to_be_visible();expect(f2).to_be_visible();original=f1.input_value();assert f2.input_value()==original
   f1.fill('Restoran QA Pertama');self.stage='first profile update';predicate=lambda r:r.request.method=='POST' and '/api/v1/admin/' in r.url and r.url.endswith('/outlet')
   with p1.expect_response(predicate,timeout=15000) as first:p1.get_by_role('button',name='Simpan nama').click()
   assert first.value.status==200;expect(f1).to_have_value('Restoran QA Pertama',timeout=15000);f2.fill('Restoran QA Kedua');self.stage='stale profile update'
   with p2.expect_response(predicate,timeout=15000) as second:p2.get_by_role('button',name='Simpan nama').click()
   assert second.value.status==409;assert self.api('owner','admin','outlet')['outlet']['name']=='Restoran QA Pertama';self.ready(p2,'/owner/outlet');expect(f2).to_have_value('Restoran QA Pertama')
  self.case('R07-outlet-stale-write',stale,p2)
 def management(self):
  import uuid
  p=self.page();a=self.case('M01-stock-search',lambda:self.stock(p),p)
  def finance():
   self.login(p,'owner','/owner/finance') if not a else self.ready(p,'/owner/finance');expect(p.locator('.ea20-finance-balance')).to_be_visible();r=self.api('owner','finance','report');assert p.locator('.ea20-finance-bar progress').evaluate_all('els=>els.map(e=>e.value)')==[abs(r['salesRevenue']),abs(r['recordedCosts'])]
  b=self.case('M02-finance',finance,p)
  def journal():
   self.ready(p,'/owner/journal');trigger=p.locator('.ea18-journal-detail').first;trigger.click();d=p.locator('.ea18-journal-drawer');expect(d).to_be_visible();expect(d.get_by_text('Debit dan kredit seimbang',exact=True)).to_be_visible();p.keyboard.press('Tab');assert d.evaluate('e=>e.contains(document.activeElement)');p.keyboard.press('Escape');expect(d).to_be_hidden();assert trigger.evaluate('e=>e===document.activeElement')
  self.case('M03-journal-drawer',journal,p,b)
  def invoice():
   # Synthetic procurement setup via actual API, UI read-only checks follow.
   self.stage='synthetic invoice setup (API)'
   for i in range(2):
    key=lambda: str(uuid.uuid4());po=self.api('BUY','inventory','purchase',{'commandId':key(),'supplierId':'supplier-demo','lines':[{'ingredientId':'rice','unit':'kg','qty':1,'unitCost':20000}]});self.api('owner','inventory','approve',{'commandId':key(),'orderId':po['id'],'version':1,'reason':'Synthetic QA'});rec=key();self.api('INV','inventory','receive',{'commandId':rec,'orderId':po['id'],'version':2,'lines':[{'ingredientId':'rice','qty':1}]});self.api('owner','finance','invoice',{'commandId':key(),'receiptId':rec,'invoiceNo':'QA-'+str(i),'amount':20000})
   self.ready(p,'/owner/invoices');expect(p.get_by_role('heading',name='Utang supplier',exact=True)).to_be_visible();s=p.get_by_label('Filter status');n=p.locator('tbody tr').count();assert n>=2;values=[o.get_attribute('value') for o in s.locator('option').all() if o.get_attribute('value')];assert values;s.select_option(values[0]);expect(s).to_have_value(values[0]);p.get_by_role('button',name='Reset filter').click();expect(s).to_have_value('');expect(p.locator('tbody tr')).to_have_count(n)
  c=self.case('M04-invoice-filter',invoice,p,b)
  def detail():p.locator('tbody a').first.click();expect(p.get_by_role('heading',name='Detail invoice')).to_be_visible(timeout=20000);expect(p.get_by_text('Referensi sumber',exact=True)).to_be_visible();expect(p.get_by_text('SISA UTANG',exact=True)).to_be_visible()
  self.case('M05-invoice-detail',detail,p,c)
  pg=self.page()
  def buyer():
   self.login(pg,'BUY','/owner/purchases');expect(pg.get_by_label('Filter status')).to_be_visible();expect(pg.locator('tbody a[href$="/review"]')).to_have_count(0);expect(pg.locator('tbody a[href$="/receive"]')).to_have_count(0);self.ready(pg,'/owner/invoices');expect(pg.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible()
  self.case('M06-buyer-purchase-scope',buyer,pg,c)
 def stock(self,p):
  self.login(p,'owner','/owner/stock');q=p.get_by_label('Cari bahan baku');expect(q).to_be_visible();n=p.locator('tbody tr').count();assert n>0;q.fill('zz-not-a-stock-item');expect(p.locator('.ea49-stock-head [aria-live]')).to_have_text('0 dari '+str(n)+' bahan');q.fill('');expect(p.locator('tbody tr')).to_have_count(n)
 def visual(self):
  for id,role,path,marker in [('V01-landing',None,'/beta','summary'),('V02-customer',None,'/customer','.item'),('V03-owner-catalog','owner','/owner/catalog','.ea18-product'),('V04-cashier','CASH','/ops/cashier','.ea11-floor'),('V05-kitchen','KIT','/ops/kitchen','.ea15-ticket')]:
   p=self.page()
   def viewport():
    self.login(p,role,path) if role else self.visit(p,path);expect(p.locator(marker).first).to_be_visible(timeout=20000)
    for w in [1440,1024,768,390,320]:
     self.stage='viewport '+str(w);p.set_viewport_size({'width':w,'height':844});p.wait_for_function('document.documentElement.scrollWidth<=innerWidth+1',timeout=3000)
   self.case(id,viewport,p)
  p=self.page()
  def motion():
   p.emulate_media(reduced_motion='reduce');self.login(p,'owner','/owner/journal');p.locator('.ea18-journal-detail').first.click();d=p.locator('.ea18-journal-drawer');expect(d).to_be_visible();assert d.evaluate("e=>getComputedStyle(e).animationName==='none'");p.keyboard.press('Escape');expect(d).to_be_hidden()
  self.case('V06-reduced-motion',motion,p)
 def close(self):
  if self.browser:
   try:self.browser.close()
   except Exception:self.record('BROWSER-CLOSE','FAIL','Browser close not verified')
  if self.server:
   try:
    if self.server.poll() is None:self.server.stdin.close();self.server.wait(timeout=25)
    assert self.server.returncode==0 and not (self.data/'RUNNING.lock').exists();self.record('HOST-STOP','PASS','Graceful isolated shutdown')
   except Exception:
    if self.server.poll() is None:self.server.kill();self.server.wait(timeout=10)
    self.record('HOST-STOP','FAIL','Graceful shutdown not verified')

def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);p.add_argument('group',choices=GROUPS);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root,a.out,a.group)
 try:
  with sync_playwright() as pw:
   try:q.open(pw);getattr(q,a.group)()
   except Exception as e:q.record('GROUP-START' if not q.rows else 'GROUP-ERROR','BLOCKED' if isinstance(e,Blocked) else 'FAIL',type(e).__name__+' at '+q.stage)
   finally:
    try:q.close()
    except Exception:q.record('HOST-CLEANUP','FAIL','Cleanup exception')
 finally:
  done={r['id'] for r in q.rows}
  for id in GROUPS[a.group]:
   if id not in done:q.record(id,'BLOCKED','Group did not reach scenario')
 return 0 if q.rows and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':sys.exit(main())
