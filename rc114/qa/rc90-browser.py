"""Synthetic expense selection UI with API witnesses; no live accounts."""
import argparse,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,safe_error,require
PLAN=['RC90-UI-01-expense-selector','RC90-UI-02-overallocation-validation','RC90-UI-03-post-and-refresh','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc90-browser');key=lambda:str(uuid.uuid4())
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);pg=q.page();owner='owner';t=q.c['tenantId'];outlet=q.c['outletId'];finance='rc90-finance';actor={'username':'synthetic-rc90-fin','password':'Synthetic!finance123'}
    q.api(owner,'merchant','users/'+outlet,{'name':'Synthetic finance','role':'FIN',**actor});q.c['actors'][finance]=actor
    q.api(owner,'finance','fund',{'commandId':key(),'amount':20000,'reason':'Synthetic production funding'});e=q.api(finance,'finance','expense',{'commandId':key(),'amount':2000,'category':'UTILITIES','reason':'Synthetic eligible production utility'});q.api(owner,'finance','approve-expense',{'commandId':key(),'expenseId':e['id'],'reason':'Synthetic approved receipt'})
    q.api(owner,'inventory','ingredient',{'commandId':key(),'id':'rc90-sauce','name':'Synthetic RC90 sauce','base':'g','minimum':0});q.api(owner,'production','recipe',{'commandId':key(),'id':'rc90-recipe','expectedVersion':0,'name':'Synthetic RC90 recipe','outputId':'rc90-sauce','expectedYield':100,'inputs':[{'ingredientId':'rice','qty':100}]})
    def selector():
     q.login(pg,owner,'/owner/production');pg.get_by_role('button',name='Posting dengan alokasi biaya',exact=True).click();select=pg.locator('#field-expenseId');expect(select).to_be_visible();expect(select.locator('option[value="'+e['id']+'"]').first).to_contain_text('Sisa');select.select_option(e['id']);require(next(x for x in q.api(owner,'production','expenses')['expenses'] if x['id']==e['id'])['remaining']==2000,'CAPACITY_MISMATCH')
    ok=q.case(PLAN[0],selector,pg)
    def invalid():
     pg.locator('#field-note').fill('Synthetic costed batch');pg.locator('#field-overheadAmount').fill('2001');pg.get_by_role('button',name='Posting batch',exact=True).click();expect(pg.locator('#field-overheadAmount-error')).to_contain_text('Alokasi melebihi');require(next(x for x in q.api(owner,'production','expenses')['expenses'] if x['id']==e['id'])['remaining']==2000,'UNEXPECTED_ALLOCATION')
    ok=q.case(PLAN[1],invalid,pg,ok)
    def post():
     pg.locator('#field-overheadAmount').fill('1400');
     with pg.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/production/'+t+'/post-costed')) as res:pg.get_by_role('button',name='Posting batch',exact=True).click()
     require(res.value.status==200,'POST_FAILED');expect(pg.get_by_text('Synthetic RC90 recipe · 100 g',exact=False)).to_be_visible();require(next(x for x in q.api(owner,'production','expenses')['expenses'] if x['id']==e['id'])['remaining']==600,'REMAINING_MISMATCH')
    q.case(PLAN[2],post,pg,ok)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
