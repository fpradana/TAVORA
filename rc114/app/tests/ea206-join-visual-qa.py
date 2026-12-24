"""Chromium rendered actual LAN HTML and CSS via a local HTTP fixture; not direct navigation."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess, urllib.request, urllib.error, urllib.parse, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/qa_ea206/visual';OUT.mkdir(parents=True,exist_ok=True)
with TemporaryDirectory(prefix='ea206-visual-') as d:
 code="""import {startBeta} from './scripts/beta-local.mjs';import {createCustomerLan} from './apps/unified-lab/customer-lan.mjs';import {readFileSync} from 'node:fs';import {join} from 'node:path';const rt=await startBeta(process.argv[1],{port:0,clean:true});const c=JSON.parse(readFileSync(join(process.argv[1],'OPS_DEMO_LOCAL.json')));rt.lab.db.raw.prepare('UPDATE outlets SET name=? WHERE tenant_id=? AND id=?').run('Kopi & Roti Nusantara',c.tenantId,c.outletId);const lan=createCustomerLan(rt.lab,()=>c,{host:'127.0.0.1',port:0,allowLoopback:true,accessCode:'synthetic-fixture'});console.log(await lan.listen());process.once('SIGTERM',async()=>{await lan.close();await rt.close();process.exit(0)});"""
 server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  base=server.stdout.readline().strip();assert base.startswith('http://127.0.0.1:')
  path='/join?table=t1';html=urllib.request.urlopen(base+path,timeout=10).read().decode();css=urllib.request.urlopen(base+'/customer-assets/style.css',timeout=10).read().decode()
  try:urllib.request.urlopen(urllib.request.Request(base+path,data=urllib.parse.urlencode({'code':'incorrect'}).encode(),headers={'Origin':base,'Accept':'text/html','Content-Type':'application/x-www-form-urlencoded'}),timeout=10)
  except urllib.error.HTTPError as e:assert e.code==403;error_html=e.read().decode()
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
   p=browser.new_page(viewport={'width':390,'height':844});p.set_default_timeout(5000)
   def render(h):p.set_content(h.replace('<link rel="stylesheet" href="/customer-assets/style.css">','<style>'+css+'</style>'))
   render(html);assert p.get_by_text('Kopi & Roti Nusantara',exact=True).is_visible();assert p.get_by_label('Kode akses restoran').is_visible();assert p.locator('form').get_attribute('action')=='/join?table=t1';assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(OUT/'join_mobile.png'));print('PASS branded mobile entry, accessible label and retained table')
   render(error_html);assert p.get_by_role('alert').is_visible();assert p.get_by_label('Kode akses restoran').get_attribute('aria-invalid')=='true';assert p.get_by_label('Kode akses restoran').input_value()=='';assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.get_by_label('Kode akses restoran').focus();p.keyboard.type('retry');assert p.get_by_label('Kode akses restoran').input_value()=='retry';p.get_by_label('Kode akses restoran').fill('');p.screenshot(path=str(OUT/'join_error_mobile.png'));print('PASS invalid code form remains editable, accessible and no overflow')
   p.set_viewport_size({'width':1440,'height':900});render(html);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(OUT/'join_desktop.png'));print('PASS desktop entry layout');browser.close()
 finally:
  server.terminate();server.wait(timeout=15)
