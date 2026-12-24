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
   tokens={}
   def api(role,mod,op,body=None):
    r=bridge('/api/v1/'+mod+'/'+c['tenantId']+'/'+op,'GET' if body is None else 'POST',{'Authorization':'Bearer '+tokens[role],'Content-Type':'application/json'},None if body is None else json.dumps(body));assert r['status']==200,r;return json.loads(r['body'])
   for role in ['WAIT','CASH','KIT']:
    a=c['actors'][role];r=bridge('/api/v1/identity/'+c['tenantId']+'/login','POST',{'Content-Type':'application/json'},json.dumps({k:a[k] for k in ['username','password','deviceId','deviceSecret']}|{'outletId':c['outletId']}));assert r['status']==200;tokens[role]=json.loads(r['body'])['token']
   rid=str(uuid.uuid4());api('WAIT','waiter','requests',{'id':rid,'tableId':'t1','guests':2,'catalogVersion':1,'lines':[{'itemId':'rice','qty':2,'variantId':None,'optionIds':['egg']},{'itemId':'tea','qty':1,'variantId':None,'optionIds':[]}]});o=api('CASH','shared','accept',{'commandId':str(uuid.uuid4()),'requestId':rid,'epoch':1})
   for t in api('KIT','kitchen','tickets')['tickets']:
    for i,status in enumerate(['PREPARING','READY','SERVED']):api('WAIT' if status=='SERVED' else 'KIT','kitchen','transition',{'commandId':str(uuid.uuid4()),'ticketId':t['id'],'version':t['version']+i,'epoch':1,'status':status})
   api('CASH','shared','settle',{'commandId':str(uuid.uuid4()),'orderId':o['id'],'version':o['version'],'epoch':1,'received':150000})
   cash=page();login(cash,'CASH','/receipts/'+o['id']);title(cash,'Detail struk');cash.locator('.receipt-paper').wait_for();print('Paid receipt loaded',flush=True)
   def print_layout():
    paper=cash.locator('.receipt-paper');assert paper.count()==1;assert 'DATA SINTETIS' in paper.inner_text();assert paper.locator('.receipt-item').count()>0;assert 'Refund berikutnya' in paper.inner_text();assert any('/receipts/' in x[0] and x[1]=='GET' and x[3]==200 for x in calls)
    cash.locator('#receipt-paper-size').select_option('58');assert paper.evaluate("e=>e.classList.contains('paper-58')");cash.emulate_media(media='print');assert cash.locator('.opsbar').is_hidden();assert cash.locator('.receipt-controls').is_hidden();assert paper.is_visible();assert paper.evaluate('e=>e.scrollWidth<=e.clientWidth+1');w58=paper.bounding_box()['width'];paper.screenshot(path=str(OUT/'receipt_58mm_print.png'));cash.emulate_media(media='screen')
    cash.locator('#receipt-paper-size').select_option('80');cash.emulate_media(media='print');assert paper.bounding_box()['width']>w58;assert paper.evaluate('e=>e.scrollWidth<=e.clientWidth+1');paper.screenshot(path=str(OUT/'receipt_80mm_print.png'));cash.emulate_media(media='screen')
   check('receipt item snapshot and print-only 58/80 mm layouts',print_layout)
   def print_readonly():
    before=len(calls);cash.evaluate('()=>{window.__printCalls=0;window.print=()=>window.__printCalls++}');click(cash,'Cetak salinan');click(cash,'Cetak salinan');assert cash.evaluate('window.__printCalls')==2;assert len(calls)==before;assert 'Status cetak fisik tidak diketahui' in cash.locator('.receipt-controls').inner_text()
   check('repeated print requests do not mutate settlement; dialog invocation stub',print_readonly)

   browser.close()
  print('PASS',passed,'injected DOM + HTTP bridge scenarios')
 finally:
  server.terminate()
  try:server.wait(timeout=5)
  except subprocess.TimeoutExpired:server.kill();server.wait()
