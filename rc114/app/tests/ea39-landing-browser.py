"""Browser rendering of actual landing bytes (no HTTP navigation claim)."""
from pathlib import Path
import base64
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'docs/qa_ea40/visual';OUT.mkdir(parents=True,exist_ok=True)
app=ROOT/'apps/unified-lab';html=(app/'beta.html').read_text().replace('<link rel="stylesheet" href="/beta-assets/style.css">','<style>'+(app/'beta.css').read_text()+'</style>')
for name in ['rice.webp','tea.webp']:
 data=base64.b64encode((app/'menu-images'/name).read_bytes()).decode();html=html.replace('/customer-assets/images/'+name,'data:image/webp;base64,'+data)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page();page.set_content(html)
 for width,height in [(1440,960),(768,1024),(390,844),(320,720)]:
  page.set_viewport_size({'width':width,'height':height});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
  assert page.locator('.grid article').count()==3
  for link in page.locator('.grid article a').all():assert link.bounding_box()['height']>=44
  assert page.locator('.pilot-notice').is_visible();assert page.locator('.intro-visual img').first.evaluate('(e)=>e.naturalWidth>0')
  page.screenshot(path=str(OUT/f'landing-{width}.png'),full_page=True);print(f'PASS landing {width}px: no horizontal overflow, three roles, 44px links, safety notice, asset decoded',flush=True)
 page.keyboard.press('Tab');assert page.locator(':focus-visible').count()==1;print('PASS keyboard focus',flush=True);b.close()
