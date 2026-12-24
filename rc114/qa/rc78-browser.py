"""Synthetic reservation seating and cashier hold, using the original browser runner."""
import argparse,time,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,safe_error,require
PLAN=['RC78-UI-01-hold','RC78-UI-02-seat','RC78-UI-03-open-order','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc78-browser');state={}
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);cash=q.page();wait=q.page();t=q.c['tenantId']
    def hold():
     now=int(time.time()*1000);r=q.api('WAIT','reservations','create',dict(commandId=str(uuid.uuid4()),name='Synthetic RC78 seating',contact='',party=2,startMs=now+600000,durationMinutes=60,tableId='t6'));state['r']=r
     state['r']=q.api('WAIT','reservations','arrive',dict(commandId=str(uuid.uuid4()),id=r['id'],version=r['version']))
     state['request']=q.api('WAIT','waiter','requests',dict(id=str(uuid.uuid4()),tableId='t6',guests=2,catalogVersion=q.api('CASH','catalog','outlets/'+q.c['outletId'])['version'],lines=[dict(itemId='tea',qty=1,variantId=None,optionIds=[])]))
     q.login(cash,'CASH','/ops/cashier');expect(cash.get_by_text('Meja reservasi hadir. Konfirmasi identitas rombongan sebelum menerima.',exact=True)).to_be_visible();require(state['r']['id'] in [h['id'] for h in q.api('CASH','shared','orders')['reservationHolds']],'HOLD_MISSING')
    ok=q.case(PLAN[0],hold,cash)
    def seat():
     cash.once('dialog',lambda d:d.accept());r=q.ack(cash,cash.get_by_role('button',name='Terima untuk reservasi',exact=True),'/shared/'+t+'/accept');require(r['reservationId']==state['r']['id'],'LINK_MISSING');state['order']=r['id'];require(sum(o.get('reservationId')==state['r']['id'] for o in q.api('CASH','shared','orders')['orders'])==1,'DUPLICATE_ORDER')
    ok=q.case(PLAN[1],seat,cash,ok)
    def closure():
     q.login(wait,'WAIT','/ops/reservations');row=wait.locator('section.panel').filter(has=wait.get_by_role('heading',name='Synthetic RC78 seating',exact=True)).last;row.get_by_role('button',name='Selesai',exact=True).click();expect(wait.get_by_text('Tutup tagihan meja sebelum menyelesaikan reservasi.',exact=True)).to_be_visible();require(any(o['id']==state['order'] for o in q.api('CASH','shared','orders')['orders']),'OPEN_ORDER_MISSING')
    q.case(PLAN[2],closure,wait,ok)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for i in PLAN:
   if i not in {r['id'] for r in q.rows}:q.record(i,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
