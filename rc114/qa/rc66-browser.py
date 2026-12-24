"""Delivery browser scenarios, synthetic loopback only; API fixture for signed callbacks."""
import argparse, hashlib, hmac, json, os, time, uuid, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from scenarios_v12 import QA, Blocked, safe_error, require
PLAN=['DEL-UI-01-channel-mapping','DEL-UI-02-review-reject','DEL-UI-03-denied','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc66-browser');secret=os.urandom(32);os.environ['TAVORA_DELIVERY_SIM_SECRET']=secret.hex()
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);pg=q.page();role='owner'
    def mapping():
     q.login(pg,role,'/owner/delivery');expect(pg.get_by_role('heading',name='Delivery simulator',exact=True)).to_be_visible();pg.get_by_role('button',name='Aktifkan channel',exact=True).click()
     with pg.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/delivery/'+q.c['tenantId']+'/channel')) as r:pg.get_by_role('button',name='Aktifkan',exact=True).click()
     require(r.value.status==200,'CHANNEL_HTTP');expect(pg.get_by_role('button',name='Nonaktifkan channel')).to_be_visible();pg.get_by_role('button',name='Tambah mapping').click();pg.locator('#field-sku').fill('RC66-TEA');pg.locator('#field-itemId').select_option('tea')
     with pg.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/delivery/'+q.c['tenantId']+'/mapping')) as r:pg.get_by_role('button',name='Simpan mapping').click()
     require(r.value.status==200,'MAPPING_HTTP');expect(pg.get_by_text('RC66-TEA',exact=True)).to_be_visible();require(q.api(role,'delivery','list')['mappings'][0]['sku']=='RC66-TEA','MAPPING_NOT_PERSISTED')
    ok=q.case(PLAN[0],mapping,pg)
    def review():
     # Intentionally mismatched amount should be shown and rejection can be committed in UI.
     t,o=q.c['tenantId'],q.c['outletId'];b=dict(eventId=str(uuid.uuid4()),externalId='RC66-ORDER',timestampMs=int(time.time()*1000),currency='IDR',lines=[dict(sku='RC66-TEA',qty=1)],providerTotal=1);raw=json.dumps(b).encode();derived=hmac.new(secret,('TAVORA-DELIVERY-SIM-V1\n'+t+'\n'+o).encode(),hashlib.sha256).digest();sig=hmac.new(derived,raw,hashlib.sha256).hexdigest()
     with urllib.request.urlopen(urllib.request.Request(q.base+'/api/v1/delivery/'+t+'/callback/'+o,data=raw,headers={'Content-Type':'application/json','X-Tavora-Delivery-Signature':sig}),timeout=12) as r:require(json.load(r)['status']=='REVIEW','EXPECTED_REVIEW')
     q.ready(pg,'/owner/delivery');pg.get_by_text('RC66-ORDER · REVIEW',exact=False).click();expect(pg.get_by_text('TOTAL_MISMATCH',exact=True)).to_be_visible();expect(pg.get_by_role('button',name='Setujui review')).to_have_count(0);pg.get_by_role('button',name='Tolak review').click();pg.locator('#field-reason').fill('Synthetic mismatch')
     with pg.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/delivery/'+t+'/reject')) as r:pg.get_by_label('Form delivery').get_by_role('button',name='Tolak review',exact=True).click()
     require(r.value.status==200,'REJECT_HTTP');expect(pg.get_by_text('RC66-ORDER · REJECTED',exact=False)).to_be_visible();require(q.api(role,'delivery','list')['orders'][0]['status']=='REJECTED','REVIEW_NOT_PERSISTED')
    q.case(PLAN[1],review,pg,requires=ok)
    def denied():
     b=q.page(390);q.login(b,'BUY','/owner/delivery');expect(b.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible();expect(b.get_by_role('link',name='Delivery simulator')).to_have_count(0)
    q.case(PLAN[2],denied)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  os.environ.pop('TAVORA_DELIVERY_SIM_SECRET',None)
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
