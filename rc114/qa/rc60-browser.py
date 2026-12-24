"""Direct browser production UI smoke; synthetic profile. UI mutations have API witnesses."""
import argparse,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,safe_error,require
PLAN=['PROD-UI-01-recipe','PROD-UI-02-post','PROD-UI-03-buyer-denied','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc60-browser')
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);pg=q.page();owner=q.c['actors'].get('owner');role='owner';q.api(role,'inventory','ingredient',dict(commandId=str(uuid.uuid4()),id='sauce-rc60',name='Synthetic sauce',base='g',minimum=0))
    def recipe():
     q.login(pg,role,'/owner/production');expect(pg.get_by_role('heading',name='Produksi bahan')).to_be_visible();pg.get_by_role('button',name='Buat resep produksi').click();pg.locator('#field-id').fill('rc60-sauce');pg.locator('#field-name').fill('Synthetic sauce recipe');pg.locator('#field-outputId').select_option('sauce-rc60');pg.locator('#field-expectedYield').fill('100');pg.locator('#field-ingredientId').select_option('rice');pg.locator('#field-qty').fill('100')
     with pg.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/production/'+q.c['tenantId']+'/recipe')) as res:pg.get_by_role('button',name='Simpan versi resep').click()
     require(res.value.status==200,'PRODUCTION_RECIPE_HTTP');expect(pg.get_by_text('Synthetic sauce recipe',exact=True)).to_be_visible();require(any(r['id']=='rc60-sauce' for r in q.api(role,'production','list')['recipes']),'RECIPE_NOT_PERSISTED')
    ok=q.case(PLAN[0],recipe,pg)
    def batch():
     inv=q.page(390);q.login(inv,'INV','/owner/production');inv.get_by_role('button',name='Posting produksi',exact=True).click();inv.locator('#field-actualYield').fill('90');inv.locator('#field-waste').fill('10');inv.locator('#field-note').fill('Synthetic batch');
     with inv.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/production/'+q.c['tenantId']+'/post')) as res:inv.get_by_role('button',name='Posting batch').click()
     require(res.value.status==200,'PRODUCTION_POST_HTTP');expect(inv.get_by_text('Synthetic sauce recipe · 90 g',exact=False)).to_be_visible();b=q.api('INV','production','list')['batches'];require(len(b)==1 and b[0]['actualYield']==90 and b[0]['waste']==10 and b[0]['totalCost']==2000,'BATCH_NOT_PERSISTED')
    q.case(PLAN[1],batch,requires=ok)
    def denied():
     b=q.page();q.login(b,'BUY','/owner/production');expect(b.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible();expect(b.get_by_role('link',name='Produksi',exact=True)).to_have_count(0)
    q.case(PLAN[2],denied)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
