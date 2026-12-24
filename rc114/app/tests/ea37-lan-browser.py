# Direct loopback browser exercise of isolated listener, not physical LAN acceptance.
from pathlib import Path
import subprocess,tempfile,os,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
code="""import {startBeta} from './scripts/beta-local.mjs';import {createCustomerLan} from './apps/unified-lab/customer-lan.mjs';import {readFileSync} from 'node:fs';import {join} from 'node:path';const rt=await startBeta(process.argv[1],{port:0});const scope=JSON.parse(readFileSync(join(process.argv[1],'OPS_DEMO_LOCAL.json')));const lan=createCustomerLan(rt.lab,()=>scope,{host:'127.0.0.1',port:0,allowLoopback:true});console.log(JSON.stringify({base:await lan.listen(),code:lan.accessCode}));process.once('SIGTERM',async()=>{await lan.close();await rt.close();process.exit(0)});"""
with tempfile.TemporaryDirectory() as d:
    srv=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        cfg=json.loads(srv.stdout.readline());base=cfg['base']
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('TAVORA_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage'])
            context=browser.new_context(viewport={'width':390,'height':844});page=context.new_page();page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(base+'/customer',timeout=8000);page.get_by_label('Kode akses restoran').fill(cfg['code']);page.get_by_role('button',name='Buka menu').click();page.get_by_role('heading',name='Nasi Goreng',exact=True).wait_for()
            page.locator('[data-item-id=rice] .add').click();page.locator('.detail-add').click();page.locator('#jump').click();page.locator('#table').select_option('t1');page.locator('#send').click();page.get_by_role('heading',name='Menunggu konfirmasi kasir').wait_for();assert not errors,errors;print('PASS actual HTTP order with isolated loopback listener',flush=True)
            page.close();page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/customer');page.get_by_role('button',name='Lihat pesanan sebelumnya').click();page.locator('#lan-recovery button').filter(has_text='Rp').click();page.get_by_role('heading',name='Menunggu konfirmasi kasir').wait_for();assert not errors,errors;print('PASS fresh tab recovers prior order via same cookie',flush=True);browser.close()
    finally:
        srv.terminate();srv.wait(timeout=10)
