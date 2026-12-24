"""Direct browser gap probes. Real API fixtures, never production data."""
import argparse,csv,json,uuid
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,require,safe_error
PLAN=['RC15-B01-journal-export','RC15-B02-invoice-filter-totals','RC15-B03-invoice-partial-paid','RC15-B04-local-only-network','HOST-STOP']
class Suite(QA):
 def checks(self):
  p=self.page()
  def journal():
   self.login(p,'owner','/owner/journal');main=p.locator('main.ea166-ready');before=self.api('owner','finance','journal');rows=before['journal'];require(len(rows)>25,'JOURNAL_FIXTURE_TOO_SMALL');expect(main.get_by_text('CSV mencakup semua hasil filter yang dimuat',exact=False)).to_be_visible();n=main.get_by_label('Halaman berikutnya');expect(n).to_be_enabled();n.click();expect(main.get_by_label('Halaman sebelumnya')).to_be_enabled()
   # Compare the downloaded data with all rows actually loaded, not only page two.
   with p.expect_download() as d:main.get_by_role('button',name='Ekspor CSV',exact=True).click()
   file=self.out/'journal-unfiltered.csv';d.value.save_as(str(file))
   with file.open(encoding='utf-8-sig',newline='') as f:export=list(csv.DictReader(f))
   require(len(export)==len(rows),'JOURNAL_EXPORT_COUNT');require(sorted(x['Referensi'] for x in export)==sorted(str(x['ref']) for x in rows),'JOURNAL_EXPORT_REFERENCE_MISMATCH');require('Aksi' not in export[0],'JOURNAL_ACTION_EXPORTED')
   period=rows[0]['period'];main.get_by_label('Periode jurnal').select_option(period);selected=[x for x in rows if x['period']==period]
   with p.expect_download() as d:main.get_by_role('button',name='Ekspor CSV',exact=True).click()
   file=self.out/'journal-filtered.csv';d.value.save_as(str(file))
   with file.open(encoding='utf-8-sig',newline='') as f:export=list(csv.DictReader(f))
   require(len(export)==len(selected) and all(x['Periode']==period for x in export),'FILTER_EXPORT_COUNT_OR_PERIOD');require(sorted(x['Referensi'] for x in export)==sorted(str(x['ref']) for x in selected),'FILTER_EXPORT_REFERENCES');require(self.api('owner','finance','journal')==before,'JOURNAL_EXPORT_MUTATED_DATA')
   if before.get('truncated'):expect(main.get_by_text('Data dibatasi API.',exact=False)).to_be_visible()
  self.case(PLAN[0],journal,p);p.context.close();p=self.page();ids=[]
  def invoices():
   self.stage='create two synthetic invoices and post independent payments';key=lambda:str(uuid.uuid4());self.api('owner','finance','fund',{'commandId':key(),'amount':100000,'reason':'Synthetic RC15 funding'})
   for i,paid in enumerate([10000,20000]):
    po=self.api('BUY','inventory','purchase',{'commandId':key(),'supplierId':'supplier-demo','lines':[{'ingredientId':'rice','unit':'kg','qty':1,'unitCost':20000}]});self.api('owner','inventory','approve',{'commandId':key(),'orderId':po['id'],'version':1,'reason':'Synthetic RC15'});rec=key();self.api('INV','inventory','receive',{'commandId':rec,'orderId':po['id'],'version':2,'lines':[{'ingredientId':'rice','qty':1}]});inv=self.api('owner','finance','invoice',{'commandId':key(),'receiptId':rec,'invoiceNo':'RC15-'+str(i),'amount':20000});req=self.api('owner','finance','request-payment',{'commandId':key(),'invoiceId':inv['id'],'amount':paid,'expectedPaid':0,'reason':'Synthetic RC15'});self.api('MGR','finance','approve-payment',{'commandId':key(),'requestId':req['id'],'reason':'Independent synthetic RC15'});ids.append(inv['id'])
   before=self.api('owner','finance','invoices');self.login(p,'owner','/owner/invoices');main=p.locator('main.ea166-ready');overview=main.get_by_label('Ringkasan invoice yang dimuat');expect(overview).to_be_visible();summary=overview.inner_text();status=main.get_by_label('Filter status');all_count=main.locator('tbody tr').count()
   for k in ['INVOICE_PART_PAID','INVOICE_SETTLED']:
    status.select_option(k);expect(status).to_have_value(k);require(overview.inner_text()==summary,'INVOICE_TOTAL_CHANGED_BY_FILTER');expect(main.locator('tbody a[href="/owner/invoices/'+ids[0 if k=='INVOICE_PART_PAID' else 1]+'"]')).to_be_visible()
   main.get_by_role('button',name='Reset filter').click();expect(status).to_have_value('');expect(main.locator('tbody tr')).to_have_count(all_count);require(overview.inner_text()==summary,'INVOICE_TOTAL_CHANGED_AFTER_RESET');require(self.api('owner','finance','invoices')==before,'INVOICE_FILTER_MUTATED_DATA')
  ok=self.case(PLAN[1],invoices,p)
  def details():
   before=self.api('owner','finance','invoices');rows={r['id']:r for r in before['invoices']};require(rows[ids[0]]['outstanding']==10000 and rows[ids[1]]['outstanding']==0,'INVOICE_FIXTURE_BALANCE');
   for i,id in enumerate(ids):
    self.ready(p,'/owner/invoices/'+id);main=p.locator('main.ea166-ready');expect(main.get_by_role('heading',name='Detail invoice')).to_be_visible();expect(main.get_by_text(rows[id]['receipt_id'],exact=True)).to_be_visible();digits=main.locator('.ea296-invoice-detail strong').inner_text();require(int(''.join(c for c in digits if c.isdigit()))==rows[id]['outstanding'],'INVOICE_REMAINING_AMOUNT');action=main.get_by_role('link',name='Ajukan pembayaran',exact=True);expect(action).to_have_count(1 if i==0 else 0)
   require(self.api('owner','finance','invoices')==before,'INVOICE_DETAIL_MUTATED_DATA')
  self.case(PLAN[2],details,p,ok);p.context.close();p=self.page(390)
  def local_only():
   # Browser-level external network blocking only; not a physical WAN disconnection.
   base=urlparse(self.base).netloc;external=[]
   def route(r):
    if urlparse(r.request.url).netloc==base:r.continue_()
    else:external.append(urlparse(r.request.url).hostname or 'other');r.abort()
   p.route('**/*',route);self.customer_cart(p);expect(p.locator('#count')).to_have_text('1 item');p.reload(wait_until='domcontentloaded');expect(p.locator('.item').first).to_be_visible(timeout=20000);(self.out/'network-scope.json').write_text(json.dumps({'external_requests_blocked':len(external),'scope':'browser route interception; physical WAN not tested'}))
  self.case(PLAN[3],local_only,p);p.context.close()
def main():
 ap=argparse.ArgumentParser();ap.add_argument('root',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=Suite(a.root,a.out,'rc15-browser')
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
