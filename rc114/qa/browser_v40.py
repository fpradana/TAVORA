"""Read-only direct navigation audit; controls inventoried, not clicked indiscriminately."""
import argparse,json,re,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,require,safe_error
OWNER=['','health','kitchen','catalog','stock','recipes','purchases','transfers','counts','finance','banks','sales','refunds','offline-sales','offline-shifts','offline-exceptions','shifts','handovers','expenses','invoices','approvals','journal','members','vouchers','outlet','branding','users','devices','audit']
OPS=[('CASH','cashier'),('CASH','receipts'),('CASH','shifts'),('CASH','service'),('WAIT','waiter'),('WAIT','service'),('KIT','kitchen')]
PLAN={
 'browser21':['B21-'+(path or 'dashboard') for path in OWNER[:15]]+['HOST-STOP'],
 'browser22':['B22-'+path for path in OWNER[15:]]+['HOST-STOP'],
 'browser24':['B24-'+role+'-'+path for role,path in OPS]+['B24-owner-nav-search','HOST-STOP'],
 'browser35':['B35-landing-repeat','B35-owner-landmarks','B35-customer-controls','HOST-STOP'],
 'browser36-firefox':['B36-firefox-public','B36-firefox-owner','HOST-STOP'],
 'browser36-webkit':['B36-webkit-public','B36-webkit-owner','HOST-STOP'],
}
class Audit(QA):
 def snapshot_controls(self,p,id):
  # Record labels and selectors, never input values, session data or DOM HTML.
  inventory=p.locator('main').evaluate('''main=>Array.from(main.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=dialog]')).filter(e=>e.getClientRects().length).map(e=>({tag:e.tagName.toLowerCase(),type:e.getAttribute('type')||'',role:e.getAttribute('role')||'',label:(e.getAttribute('aria-label')||Array.from(e.labels||[]).map(l=>l.textContent).join(' ')||(['BUTTON','A'].includes(e.tagName)?e.textContent:'')).trim().slice(0,120),required:e.required||e.getAttribute('aria-required')==='true',disabled:!!e.disabled||e.getAttribute('aria-disabled')==='true'}))''')
  (self.out/(id+'-controls.json')).write_text(json.dumps(inventory,ensure_ascii=False,indent=2),encoding='utf8')
 def ready_audit(self,p,id):
  main=p.locator('main.ea166-ready');expect(main).to_be_visible(timeout=25000);expect(main.get_by_role('heading',name='Halaman tidak tersedia')).to_have_count(0);expect(main.get_by_role('heading',level=1)).to_have_count(1);expect(p.locator('input[type=password]')).to_have_count(0)
  require(main.get_by_role('heading',level=1).inner_text().strip()!='','EMPTY_PAGE_HEADING');self.snapshot_controls(p,id)
 def routes(self,paths,prefix):
  p=self.page();state={'login':False}
  for path in paths:
   id=prefix+(path or 'dashboard');url='/owner'+('/'+path if path else '')
   def action():
    if not state['login']:
     self.login(p,'owner',url);state['login']=True
    else:self.ready(p,url)
    self.stage='page heading and controls '+url;self.ready_audit(p,id)
   self.case(id,action,p)
   # Do not allow a failure to poison subsequent routes; reset only if session absent.
   if p.locator('input[type=password]').count():state['login']=False
  p.context.close()
 def ops(self):
  for role,path in OPS:
   p=self.page();id='B24-'+role+'-'+path
   def action():self.login(p,role,'/ops/'+path);self.ready_audit(p,id)
   self.case(id,action,p);p.context.close()
  p=self.page()
  def nav():
   self.login(p,'owner','/owner');s=p.get_by_label('Cari menu navigasi');s.fill('zzzz-synthetic-no-match');expect(p.get_by_text('Menu tidak ditemukan.',exact=True)).to_be_visible();s.press('Escape');expect(s).to_have_value('');s.fill('kesehatan operasional');s.press('Enter');p.wait_for_url(self.base+'/owner/health',timeout=20000);self.ready_audit(p,'B24-owner-nav-search')
  self.case('B24-owner-nav-search',nav,p)
 def visual_checks(self):
  p=self.page(1280)
  def repeat():
   # Same-run render repeatability, not approved-baseline visual regression.
   from PIL import Image,ImageChops
   self.visit(p,'/beta');p.evaluate('document.fonts.ready');p.emulate_media(reduced_motion='reduce');a=self.out/'landing-first.png';b=self.out/'landing-second.png'
   p.screenshot(path=str(a),animations='disabled',timeout=15000);p.reload(wait_until='domcontentloaded');p.evaluate('document.fonts.ready');p.screenshot(path=str(b),animations='disabled',timeout=15000)
   with Image.open(a) as x,Image.open(b) as y:
    require(x.size==y.size,'SCREENSHOT_DIMENSION_CHANGED');d=ImageChops.difference(x.convert('RGB'),y.convert('RGB'));changed=sum(pixel!=(0,0,0) for pixel in d.getdata());ratio=changed/(x.width*x.height);d.save(self.out/'landing-difference.png')
   (self.out/'visual-repeat.json').write_text(json.dumps({'changed_pixel_ratio':ratio,'threshold':0.01,'kind':'same run, same engine, same viewport'},indent=2));require(ratio<=0.01,'RENDER_REPEAT_DIFFERENCE')
  self.case('B35-landing-repeat',repeat,p);p.context.close();p=self.page()
  def landmarks():
   self.login(p,'owner','/owner/catalog');expect(p.get_by_role('navigation',name='Navigasi utama')).to_have_count(1);expect(p.locator('main')).to_have_count(1);self.ready_audit(p,'B35-owner-landmarks');p.keyboard.press('Tab');require(p.evaluate('document.activeElement!==document.body'),'KEYBOARD_FOCUS_MISSING')
  self.case('B35-owner-landmarks',landmarks,p);p.context.close();p=self.page(390)
  def controls():
   self.customer_cart(p);expect(p.locator('#count')).to_have_text('1 item');self.snapshot_controls(p,'B35-customer-controls');require(p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'MOBILE_HORIZONTAL_OVERFLOW')
  self.case('B35-customer-controls',controls,p)
 def cross(self,pw,engine):
  # Start using known compatible engine, then switch to the requested engine.
  self.browser.close();self.browser=None
  try:self.browser=getattr(pw,engine).launch(headless=True)
  except Exception:raise Blocked(engine+' browser not installed/launchable')
  p=self.page(390)
  self.case('B36-'+engine+'-public',lambda:self.customer_cart(p),p);p.context.close();p=self.page()
  def owner():self.login(p,'owner','/owner/catalog');expect(p.locator('.ea18-product').first).to_be_visible(timeout=20000);self.ready_audit(p,'B36-'+engine+'-owner')
  self.case('B36-'+engine+'-owner',owner,p)
def main():
 a=argparse.ArgumentParser();a.add_argument('root',type=Path);a.add_argument('out',type=Path);a.add_argument('group',choices=PLAN);a=a.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=Audit(a.root,a.out,a.group)
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw)
    if a.group=='browser21':q.routes(OWNER[:15],'B21-')
    elif a.group=='browser22':q.routes(OWNER[15:],'B22-')
    elif a.group=='browser24':q.ops()
    elif a.group=='browser35':q.visual_checks()
    else:q.cross(pw,a.group.split('-')[-1])
   except Exception as e:q.record('GROUP-START' if not q.rows else 'GROUP-ERROR','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN[a.group]:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN[a.group]) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
