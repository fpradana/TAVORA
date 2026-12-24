"""Synthetic delivery admission via real cashier and owner browser, no provider calls."""
import argparse, hashlib, hmac, json, os, time, uuid, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from scenarios_v12 import QA, Blocked, safe_error, require
PLAN=['DEL72-01-approved-queue','DEL72-02-cashier-admission','DEL72-03-owner-reconciliation','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc72-browser');secret=os.urandom(32);os.environ['TAVORA_DELIVERY_SIM_SECRET']=secret.hex();state={}
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);cash=q.page();owner=q.page();t,o=q.c['tenantId'],q.c['outletId'];external='RC72-BROWSER'
    def setup():
     q.api('owner','delivery','channel',dict(commandId=str(uuid.uuid4()),expectedVersion=0,enabled=True))
     q.api('owner','delivery','mapping',dict(commandId=str(uuid.uuid4()),sku='RC72-TEA',itemId='tea',expectedVersion=0))
     cat=q.api('CASH','catalog','outlets/'+o)['catalog'];price=next(x['price'] for x in cat['items'] if x['id']=='tea');b=dict(eventId=str(uuid.uuid4()),externalId=external,timestampMs=int(time.time()*1000),currency='IDR',lines=[dict(sku='RC72-TEA',qty=1)],providerTotal=price);raw=json.dumps(b).encode();derived=hmac.new(secret,('TAVORA-DELIVERY-SIM-V1\n'+t+'\n'+o).encode(),hashlib.sha256).digest();sig=hmac.new(derived,raw,hashlib.sha256).hexdigest()
     with urllib.request.urlopen(urllib.request.Request(q.base+'/api/v1/delivery/'+t+'/callback/'+o,data=raw,headers={'Content-Type':'application/json','X-Tavora-Delivery-Signature':sig}),timeout=12) as r:require(json.load(r)['status']=='READY','EXPECTED_READY')
     q.api('owner','delivery','approve',dict(commandId=str(uuid.uuid4()),externalId=external,expectedVersion=1,reason='Synthetic approval'))
     q.login(cash,'CASH','/ops/cashier');expect(cash.get_by_role('heading',name='Delivery simulator',exact=True)).to_be_visible();expect(cash.get_by_role('heading',name=external,exact=True)).to_be_visible();pending=q.api('CASH','delivery','queue')['orders'];require(len(pending)==1 and pending[0]['ready'],'QUEUE_NOT_READY');state['total']=pending[0]['localTotal']
    ok=q.case(PLAN[0],setup,cash)
    def admit():
     cash.locator('#f-delivery-'+external).select_option('t6');cash.once('dialog',lambda d:d.accept());result=q.ack(cash,cash.get_by_role('button',name='Masukkan ke POS',exact=True),'/delivery/'+t+'/admit');require(result['status']=='ADMITTED' and result['localTotal']==state['total'],'ADMISSION_RESULT');state['order']=result['orderId'];require(not q.api('CASH','delivery','queue')['orders'],'QUEUE_NOT_CLEARED');matches=[r for r in q.api('CASH','shared','orders')['orders'] if r['id']==state['order']];require(len(matches)==1 and matches[0]['delivery']['externalId']==external,'POS_LINK_MISSING');tickets=q.api('KIT','kitchen','tickets')['tickets'];require(any(x['orderId']==state['order'] and x['status']=='QUEUED' for x in tickets),'KITCHEN_NOT_DISPATCHED')
    ok=q.case(PLAN[1],admit,cash,ok)
    def reconcile():
     q.login(owner,'owner','/owner/delivery');owner.get_by_text(external+' · ADMITTED',exact=False).click();expect(owner.get_by_text('LOCAL_OPEN',exact=True)).to_be_visible();expect(owner.get_by_text('Belum diverifikasi',exact=True)).to_be_visible();r=next(x for x in q.api('owner','delivery','list')['orders'] if x['externalId']==external)['reconciliation'];require(r['orderId']==state['order'] and r['localPaid']==0 and r['providerSettlement']=='NOT_VERIFIED','RECONCILIATION_WRONG')
    q.case(PLAN[2],reconcile,owner,ok)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  os.environ.pop('TAVORA_DELIVERY_SIM_SECRET',None)
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
