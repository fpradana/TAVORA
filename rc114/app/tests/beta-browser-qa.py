"""Direct Chromium network smoke, no mocked HTTP; local synthetic temporary DB only."""
from pathlib import Path
import json, subprocess, tempfile, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='tavora-beta-browser-') as d:
    code="""import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"""
    server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        base=server.stdout.readline().strip(); assert base.startswith('http://127.0.0.1:')
        c=json.loads((Path(d)/'OPS_DEMO_LOCAL.json').read_text())
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
            ctx=browser.new_context(viewport={'width':1440,'height':900});page=ctx.new_page();page.set_default_timeout(6000)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(base+'/beta');page.get_by_role('heading',name='Mulai uji operasional.').wait_for();page.get_by_role('link',name='Buka back office').wait_for();page.screenshot(path=str(ROOT/'docs/BETA_PREP01_LANDING.png'));print('PASS direct beta landing',flush=True)
            with page.expect_popup() as pop:page.get_by_role('link',name='Buka operasional').click()
            ops=pop.value;ops.set_default_timeout(6000);ops.get_by_role('heading',name='Masuk operasional').wait_for()
            a=c['actors']['CASH']
            for k,v in [('tenant',c['tenantId']),('outlet',c['outletId']),('username',a['username']),('password',a['password']),('device',a['deviceId']),('secret',a['deviceSecret'])]:ops.locator('#f-'+k).fill(v)
            ops.get_by_role('button',name='Masuk',exact=True).click();ops.get_by_role('link',name='Shift kasir',exact=True).wait_for();ops.get_by_role('link',name='Shift kasir',exact=True).click();ops.get_by_role('link',name='Buka shift',exact=True).click();ops.locator('#f-opening').fill('50000');ops.get_by_role('button',name='Buka shift',exact=True).click();ops.get_by_role('heading',name='Shift aktif',exact=True).wait_for();print('PASS actual cashier login and open shift',flush=True)
            with page.expect_popup() as pop:page.get_by_role('link',name='Buka back office').click()
            owner=pop.value;owner.set_default_timeout(6000);owner.get_by_role('heading',name='Masuk ke back office').wait_for();a=c['actors']['owner']
            for label,v in [('Tenant ID',c['tenantId']),('Outlet ID',c['outletId']),('Username',a['username']),('Password',a['password'])]:owner.get_by_label(label,exact=True).fill(v)
            owner.get_by_role('button',name='Masuk',exact=True).click();owner.get_by_role('link',name='Dashboard',exact=True).wait_for();print('PASS actual owner login',flush=True)
            assert not errors;browser.close()
    finally:
        server.terminate();server.wait(timeout=10)
