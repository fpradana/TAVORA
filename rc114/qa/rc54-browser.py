"""Direct browser QA for reservation create, overlap, cancel, RBAC. Synthetic profile only."""
import argparse,datetime,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,safe_error,require
PLAN=['RES-UI-01-create','RES-UI-02-overlap','RES-UI-03-cancel','RES-UI-04-role-denied','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc54-browser')
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);pg=q.page(); start=(datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7)))+datetime.timedelta(hours=2)).strftime('%Y-%m-%dT%H:%M')
    def fill(name):
     pg.get_by_role('button',name='Reservasi baru',exact=True).click();pg.locator('#f-res-name').fill(name);pg.locator('#f-res-time').fill(start);pg.locator('#f-res-table').select_option('t1')
    def create():
     q.login(pg,'WAIT','/ops/reservations');expect(pg.get_by_role('heading',name='Reservasi meja')).to_be_visible();fill('Synthetic RC54 guest');pg.get_by_role('button',name='Buat reservasi',exact=True).click();expect(pg.get_by_text('Perubahan reservasi dikonfirmasi server.',exact=True)).to_be_visible();expect(pg.get_by_role('heading',name='Synthetic RC54 guest')).to_be_visible();r=q.api('WAIT','reservations',f'list?from={int(time.time()*1000)-86400000}&to={int(time.time()*1000)+7*86400000}');require(sum(x['name']=='Synthetic RC54 guest' for x in r['reservations'])==1,'RESERVATION_MISSING')
    ok=q.case(PLAN[0],create,pg)
    def overlap():
     fill('Synthetic conflicting guest');pg.get_by_role('button',name='Buat reservasi',exact=True).click();expect(pg.get_by_text('Jadwal meja bertabrakan. Pilih waktu atau meja lain.',exact=True)).to_be_visible();expect(pg.get_by_role('heading',name='Synthetic conflicting guest')).to_have_count(0);pg.get_by_role('button',name='Tutup',exact=True).click()
    q.case(PLAN[1],overlap,pg,ok)
    def cancel():
     row=pg.locator('section.panel').filter(has=pg.get_by_role('heading',name='Synthetic RC54 guest',exact=True)).last;row.get_by_role('button',name='Batalkan',exact=True).click();pg.locator('#f-res-reason').fill('Synthetic cancellation');pg.get_by_role('button',name='Konfirmasi pembatalan').click();expect(pg.get_by_text('Perubahan reservasi dikonfirmasi server.',exact=True)).to_be_visible();expect(pg.get_by_text('2 tamu ·',exact=False).filter(has_text='Dibatalkan')).to_be_visible()
    q.case(PLAN[2],cancel,pg,ok)
    def deny():
     p2=q.page(390);q.login(p2,'CASH','/ops/reservations');expect(p2.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible();expect(p2.get_by_role('link',name='Reservasi',exact=True)).to_have_count(0)
    q.case(PLAN[3],deny)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
