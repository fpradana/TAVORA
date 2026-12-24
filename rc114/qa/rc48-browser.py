"""Direct browser checks against an activated disposable profile; no live database."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import scenarios_v12 as base
from scenarios_v12 import QA,Blocked,safe_error,require
base.CODE="""import {prepareUnified,createUnifiedServer} from './apps/unified-lab/server.mjs';import {setupOps} from './scripts/ops-demo-setup.mjs';import {writeFileSync} from 'node:fs';import {join} from 'node:path';import {randomUUID} from 'node:crypto';const dir=process.argv[1];let now=Date.parse('2026-12-01T03:59:00+07:00');const lab=prepareUnified(dir,{now:()=>now});const server=createUnifiedServer(lab,{workspace:true,beta:true});await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});const base='http://127.0.0.1:'+server.address().port;const {creds,tokens}=await setupOps(base,lab.operatorToken,()=>{},{businessDatePolicy:{timezone:'Asia/Jakarta',cutoffMinutes:240}});async function fund(amount){const r=await fetch(base+'/api/v1/finance/'+creds.tenantId+'/fund',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tokens.owner},body:JSON.stringify({commandId:randomUUID(),amount,reason:'Synthetic cutoff QA'})});if(!r.ok)throw Error('FIXTURE_FUND_FAILED');}await fund(1111);now+=60000;await fund(2222);writeFileSync(join(dir,'OPS_DEMO_LOCAL.json'),JSON.stringify(creds),{mode:0o600});console.log('QA_READY '+base);let closing=false;async function stop(){if(closing)return;closing=true;server.closeAllConnections();await new Promise(r=>server.close(r));lab.db.close();process.exit(0)};process.stdin.resume();process.stdin.once('end',stop);process.once('SIGTERM',stop);"""
PLAN=['RC48-B01-policy-locked','RC48-B02-journal-business-date','RC48-B03-journal-drawer','HOST-STOP']
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=QA(a.root.resolve(),a.out.resolve(),'rc48-browser')
 try:
  with sync_playwright() as pw:
   try:
    q.open(pw);pg=q.page()
    def policy():
     q.login(pg,'owner','/owner/outlet');expect(pg.get_by_text('Business date v1 (terkunci)',exact=True)).to_be_visible();expect(pg.get_by_role('button',name='Aktifkan hari operasional')).to_have_count(0);expect(pg.get_by_text('04:00 (240 menit)',exact=True)).to_be_visible()
    ok=q.case(PLAN[0],policy,pg)
    def journal():
     if ok:q.ready(pg,'/owner/journal')
     else:q.login(pg,'owner','/owner/journal')
     expect(pg.get_by_role('columnheader',name='Tanggal operasional')).to_be_visible();expect(pg.locator('tbody').get_by_text('2026-11-30',exact=True).first).to_be_visible();expect(pg.locator('tbody').get_by_text('2026-12-01',exact=True).first).to_be_visible();r=q.api('owner','finance','journal');require(any(x['business_date']=='2026-11-30' and x['period']=='2026-11' for x in r['journal']),'NOVEMBER_PERIOD_MISMATCH');require(any(x['business_date']=='2026-12-01' and x['period']=='2026-12' for x in r['journal']),'DECEMBER_PERIOD_MISMATCH')
    j=q.case(PLAN[1],journal,pg)
    def drawer():
     row=pg.locator('tbody tr').filter(has_text='2026-11-30').first;row.get_by_role('button',name='Rincian').click();d=pg.get_by_role('dialog');expect(d).to_be_visible();expect(d.get_by_text('2026-11-30',exact=True)).to_be_visible();expect(d.get_by_text('Timestamp UTC',exact=True)).to_be_visible()
    q.case(PLAN[2],drawer,pg,j)
   except Exception as e:q.record('GROUP-START','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Scenario not reached')
 return 0 if len(q.rows)==len(PLAN) and all(r['status']=='PASS' for r in q.rows) else 1
if __name__=='__main__':raise SystemExit(main())
