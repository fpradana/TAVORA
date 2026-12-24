"""Injected browser UI fixture. Real auth endpoints separately tested in beta-demo-login.test.mjs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];out=R/'docs/screenshots_ea08';out.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page(viewport={'width':1440,'height':900});p.set_default_timeout(3000)
 for kind,role,label in [('owner','owner','Owner'),('ops','CASH','Kasir')]:
  p.goto('about:blank');css=(R/'apps/owner-lab/style.css').read_text()+((R/'apps/ops-lab/style.css').read_text() if kind=='ops' else '')
  p.set_content('<style>'+css+'</style><div id="app"></div>');p.evaluate('''()=>{window.__store={};window.__calls=[];Object.defineProperty(window,'sessionStorage',{configurable:true,value:{getItem:k=>window.__store[k]??null,setItem:(k,v)=>window.__store[k]=v,removeItem:k=>delete window.__store[k]}});window.fetch=async(url,opts={})=>{window.__calls.push({url,opts});if(url==='/owner/bootstrap')return {ok:true,json:async()=>({mode:'UNIFIED',demoLogin:true})};if(url==='/beta-api/demo-roles')return {ok:true,json:async()=>({enabled:true,roles:['owner','MGR','BUY','INV','CASH','WAIT','KIT']})};if(url==='/beta-api/demo-login')return {ok:true,json:async()=>({token:'fixture-token',tenantId:'fixture-tenant',outletId:'fixture-outlet',deviceId:'fixture-device'})};throw Error('Unexpected request')};}''')
  src=(R/f'apps/{kind}-lab/app.js').read_text().replace('location.reload()','window.__reloaded=true')
  p.add_script_tag(content='(()=>{'+src+'})()');p.get_by_role('button',name=label,exact=False).first.wait_for();assert p.locator('.demo-role').count()==(4 if kind=='owner' else 3);assert not p.locator('.manual-login form').is_visible();p.screenshot(path=str(out/f'{kind}_quick_login.png'));p.locator('.manual-login summary').click();assert p.locator('.manual-login form').is_visible();p.locator('.manual-login summary').click();p.get_by_role('button',name=label,exact=False).first.click();p.wait_for_function('window.__reloaded===true');assert p.evaluate('JSON.parse(window.__calls.at(-1).opts.body).role')==role;assert p.evaluate('window.__calls.at(-1).opts.headers["X-Tavora-Demo"]')=='synthetic-only';assert 'fixture-token' in p.evaluate('JSON.stringify(window.__store)');print('PASS',kind,'role picker/manual fallback/session',flush=True)
 b.close()
print('SUMMARY 2/2')
