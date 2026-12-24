"""Synthetic landing HTTP + browser render. Direct navigation attempted; fallback explicitly labelled."""
from pathlib import Path
import base64, json, subprocess, tempfile, urllib.request, os, re
from playwright.sync_api import sync_playwright, Error
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea300/visual';OUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='ea300-landing-') as d:
    code="import {startBeta} from './scripts/beta-local.mjs';const rt=await startBeta(process.argv[1],{port:0});console.log(rt.base);process.once('SIGTERM',async()=>{await rt.close();process.exit(0)});"
    server=subprocess.Popen(['node','--input-type=module','-e',code,d],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        base=server.stdout.readline().strip(); assert base.startswith('http://127.0.0.1:'),base
        def get(path):
            with urllib.request.urlopen(base+path,timeout=8) as r: return r.read(),dict(r.headers)
        html,headers=get('/beta'); css,_=get('/beta-assets/style.css'); assert html==(ROOT/'apps/unified-lab/beta.html').read_bytes(); assert css==(ROOT/'apps/unified-lab/beta.css').read_bytes(); assert "default-src 'none'" in headers['Content-Security-Policy'];print('PASS actual HTTP landing HTML, CSS and CSP headers',flush=True)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);p=browser.new_page(viewport={'width':1440,'height':960});p.set_default_timeout(5000)
            mode='DIRECT'
            try:
                r=p.goto(base+'/beta',timeout=5000);assert r and r.status==200; assert p.get_by_role('heading',name='Sebelum mulai').count()==1
            except (Error,AssertionError):
                p.close();p=browser.new_page(viewport={'width':1440,'height':960});p.set_default_timeout(5000);mode='STATIC_HTTP_ASSET_BRIDGE';markup=html.decode().replace('<link rel="stylesheet" href="/beta-assets/style.css">','<style>'+css.decode()+'</style>')
                for src in re.findall(r'<img src="([^"]+)"',markup):
                    raw,h=get(src);markup=markup.replace('src="'+src+'"','src="data:'+h['Content-Type'].split(';')[0]+';base64,'+base64.b64encode(raw).decode()+'"')
                p.set_content(markup);print('DIRECT navigation unavailable; using exact HTTP HTML/CSS and fetched images in set_content, no direct browser network/CSP acceptance.',flush=True)
            assert p.get_by_role('heading',name='Sebelum mulai').count()==1
            assert p.get_by_text('Data sintetis saja',exact=True).is_visible()
            assert [p.get_by_role('link',name=n).get_attribute('href') for n in ['Buka menu pelanggan','Buka back office','Buka operasional']]==['/customer','/owner','/ops'];print('PASS role workspace links and scope notice',flush=True)
            assert p.evaluate('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)');p.screenshot(path=str(OUT/'landing-desktop.png'),full_page=True);print('PASS desktop assets and render',flush=True)
            s=p.locator('summary');s.focus();s.press('Enter');assert p.locator('details').get_attribute('open') is not None;s.press('Enter');assert p.locator('details').get_attribute('open') is None;print('PASS keyboard help disclosure',flush=True)
            for width in [390,320]:
                p.set_viewport_size({'width':width,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
                if width==390:p.screenshot(path=str(OUT/'landing-mobile.png'),full_page=True)
            print('PASS responsive 390px and 320px no horizontal overflow',flush=True);print('MODE '+mode,flush=True);browser.close()
    finally:
        server.terminate();server.wait(timeout=15)
