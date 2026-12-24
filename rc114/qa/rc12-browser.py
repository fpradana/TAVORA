"""Direct Playwright acceptance gap checks; no production data, no automated sign-off."""
import argparse,json,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,require,safe_error
PLAN=['RC12-B01-journal-keyboard','RC12-B02-health-real-file','RC12-B03-health-oversize','HOST-STOP']
class Suite(QA):
 def checks(self):
  p=self.page()
  def keyboard():
   self.login(p,'owner','/owner/journal');p.emulate_media(reduced_motion='reduce');trigger=p.locator('.ea18-journal-detail').first;trigger.focus();p.keyboard.press('Enter');d=p.get_by_role('dialog');expect(d).to_be_visible();expect(d.get_by_role('button',name='Tutup rincian jurnal')).to_be_visible();require(d.evaluate('e=>e.contains(document.activeElement)'),'DIALOG_INITIAL_FOCUS');
   for key in ['Tab','Tab','Shift+Tab','Shift+Tab']:
    p.keyboard.press(key);require(d.evaluate('e=>e.contains(document.activeElement)'),'DIALOG_FOCUS_ESCAPED')
   p.keyboard.press('Escape');expect(d).to_have_count(0);require(trigger.evaluate('e=>e===document.activeElement'),'DIALOG_FOCUS_NOT_RESTORED')
  self.case(PLAN[0],keyboard,p);p.context.close();p=self.page();payload=None
  def real_report():
   nonlocal payload
   self.stage='generate real stopped-profile report';code="import {startBeta} from './scripts/beta-local.mjs';import {inspectColdHealth} from './scripts/ea76-beta-backup.mjs';const dir=process.argv[1];const rt=await startBeta(dir,{port:0,richDemo:true,commercialDemo:true,premiumDemo:true,liveDemo:true,restaurantDemo:true});await rt.close();console.log('RC12_HEALTH '+JSON.stringify(await inspectColdHealth(dir)));"
   with tempfile.TemporaryDirectory(prefix='Tavora RC12 health ') as tmp:
    result=subprocess.run(['node','--input-type=module','-e',code,str(Path(tmp)/'profile')],cwd=self.root,capture_output=True,text=True,timeout=90,check=True)
    line=next(x for x in result.stdout.splitlines() if x.startswith('RC12_HEALTH '));report=json.loads(line[len('RC12_HEALTH '):]);require(report['status']=='VERIFIED','HEALTH_FIXTURE_NOT_VERIFIED');payload=json.dumps(report).encode()
   self.login(p,'owner','/owner/health');field=p.get_by_label('File laporan JSON');expect(field).to_be_visible();requests=[]
   def record(r):requests.append(r.method)
   p.on('request',record)
   try:
    field.set_input_files({'name':'cold-health.json','mimeType':'application/json','buffer':payload});expect(p.get_by_role('heading',name='Pemeriksaan terpilih dilaporkan lulus')).to_be_visible();expect(p.get_by_text('Snapshot historis, bukan status live')).to_be_visible();expect(p.get_by_text('Format laporan diterima. Sumber belum diautentikasi.')).to_be_visible();require(all(m=='GET' for m in requests),'HEALTH_IMPORT_NON_READ_REQUEST')
   finally:p.remove_listener('request',record)
  ok=self.case(PLAN[1],real_report,p)
  def oversize():
   field=p.get_by_label('File laporan JSON');field.set_input_files({'name':'too-large.json','mimeType':'application/json','buffer':payload+b' '*16385});expect(p.get_by_text('Laporan ditolak.',exact=False)).to_be_visible();expect(p.get_by_role('heading',name='Pemeriksaan terpilih dilaporkan lulus')).to_have_count(0);expect(p.locator('.ea290-summary')).to_have_count(0);p.get_by_role('button',name='Bersihkan laporan').click();expect(p.get_by_text('Belum ada laporan dipilih.')).to_be_visible()
  self.case(PLAN[2],oversize,p,ok)
def main():
 ap=argparse.ArgumentParser();ap.add_argument('root',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=Suite(a.root,a.out,'rc12-browser')
 try:
  with sync_playwright() as pw:
   try:q.open(pw);q.checks()
   except Exception as e:q.record('GROUP-START' if not q.rows else 'GROUP-ERROR','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
