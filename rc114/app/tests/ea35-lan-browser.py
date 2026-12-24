# Direct Chromium HTTP test; no mocked storage, no request bridge. Requires Playwright + Chromium.
from pathlib import Path
import subprocess,tempfile,os,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
code="""import {startBeta} from './scripts/beta-local.mjs';import {networkInterfaces} from 'node:os';import {privateIPv4} from './apps/unified-lab/customer-lan.mjs';const ip=Object.values(networkInterfaces()).flat().find(x=>!x.internal&&privateIPv4(x.address))?.address;if(!ip)throw Error('PRIVATE_IPV4_REQUIRED');const rt=await startBeta(process.argv[1],{port:0,customerLan:{host:ip,port:0}});console.log(JSON.stringify({base:rt.lanBase,code:rt.lanAccessCode}));process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"""
with tempfile.TemporaryDirectory() as d:
    srv=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        cfg=json.loads(srv.stdout.readline());base=cfg['base']
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('TAVORA_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':390,'height':844});page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(base+'/customer',timeout=8000);page.get_by_label('Kode akses restoran').fill(cfg['code']);page.get_by_role('button',name='Buka menu').click();page.get_by_role('heading',name='Nasi Goreng',exact=True).wait_for();assert page.evaluate('!isSecureContext');assert page.evaluate('typeof crypto.randomUUID === "undefined"');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');print('PASS direct private HTTP browser pairing and responsive menu',flush=True)
            page.locator('[data-item-id=rice] .add').click();page.locator('.detail-add').click();page.locator('#jump').click();page.locator('#table').select_option('t1');page.locator('#send').click();page.get_by_role('heading',name='Menunggu konfirmasi kasir').wait_for();assert not errors,errors;print('PASS non-secure-context UUID, actual HTTP order and status',flush=True)
            page.reload();page.get_by_role('heading',name='Menunggu konfirmasi kasir').wait_for();assert not errors,errors;print('PASS refresh retains session and order',flush=True);browser.close()
    finally:
        srv.terminate();srv.wait(timeout=10)
