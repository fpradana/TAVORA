"""New browser cases; direct Playwright navigation only, API fixture/witness called out."""
import argparse,json,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from scenarios_v12 import QA,Blocked,safe_error,require
PLAN=['B13-01-cart-isolation','B15-01-receipt-paper-preview','B17-01-invoice-candidates','B16-01-purchase-role-actions','B18-01-health-invalid-replacement','B18-02-health-buyer-denial']
class BrowserQA(QA):
 def run_cases(self):
  a,b=self.page(390),self.page(390)
  def cart_isolation():
   self.customer_cart(a);self.visit(b,'/customer');expect(b.locator('.item').first).to_be_visible(timeout=20000);expect(b.locator('#header-count')).to_have_text('0');expect(b.locator('.cart-line')).to_have_count(0);expect(a.locator('.cart-line')).to_have_count(1);b.reload(wait_until='domcontentloaded');expect(b.locator('.item').first).to_be_visible(timeout=20000);expect(b.locator('#header-count')).to_have_text('0');expect(b.locator('.cart-line')).to_have_count(0);expect(a.locator('#count')).to_have_text('1 item')
  self.case(PLAN[0],cart_isolation,a);a.context.close();b.context.close()
  p=self.page()
  def receipt():
   # Read an existing synthetic receipt; changing print preferences is local only.
   self.login(p,'CASH','/ops/receipts');receipts=self.api('CASH','shared','receipts')['receipts'];require(bool(receipts),'MISSING_SYNTHETIC_RECEIPT');rid=receipts[0]['orderId'];before=self.api('CASH','shared','receipts/'+rid);path='/ops/receipts/'+rid;self.ready(p,path);paper=p.get_by_role('article',name='Salinan struk');expect(paper).to_be_visible();name=p.get_by_label('Nama cetak lokal');size=p.get_by_label('Lebar kertas');name.fill('Synthetic QA20');size.select_option('58');expect(paper).to_have_class(__import__('re').compile(r'\bpaper-58\b'));expect(paper.get_by_role('heading',name='Synthetic QA20')).to_be_visible();expect(paper.get_by_text('SALINAN STRUK · DATA SINTETIS')).to_be_visible();p.get_by_role('button',name='Simpan preferensi cetak').click();expect(p.get_by_text('Preferensi tersimpan untuk akun dan perangkat ini.')).to_be_visible();self.ready(p,path);expect(p.get_by_label('Lebar kertas')).to_have_value('58');p.get_by_role('button',name='Reset preferensi').click();expect(paper).to_have_class(__import__('re').compile(r'\bpaper-80\b'));require(self.api('CASH','shared','receipts/'+rid)==before,'RECEIPT_MUTATED')
  self.case(PLAN[1],receipt,p);p.context.close()
  p=self.page()
  def invoice_candidates():
   self.login(p,'owner','/owner/invoices/new')
   self.stage='invoice form loaded';main=p.locator('main.ea166-ready');expect(main.get_by_role('heading',name='Catat invoice',exact=True)).to_be_visible();expect(main.locator('.errorbox')).to_have_count(0)
   before=self.api('owner','finance','report');invoices=self.api('owner','finance','invoices')['invoices'];movements=self.api('owner','inventory','movements')['movements'];invoiced={x['receipt_id'] for x in invoices};refs=list(dict.fromkeys(x['ref'] for x in movements if x['kind']=='RECEIVE' and isinstance(x.get('ref'),str) and x['ref'] and x['ref'] not in invoiced))
   empty=main.get_by_role('heading',name='Tidak ada kandidat penerimaan pada daftar',exact=True);candidate=main.locator('select#field-receiptId[name=receiptId]')
   self.stage='invoice candidate options match API projection'
   if refs:
    expect(empty).to_have_count(0);expect(candidate).to_have_count(1);expect(candidate).to_be_visible();expect(candidate).to_have_attribute('required','');expect(main.locator('label[for=field-receiptId]')).to_contain_text('Referensi penerimaan');actual=candidate.locator('option').evaluate_all('(options)=>options.map(o=>o.value)');require(actual==['']+refs,'INVOICE_CANDIDATE_OPTIONS_MISMATCH');expect(candidate).to_have_value('');expect(main.locator('#field-invoiceNo')).to_be_visible();expect(main.locator('#field-amount')).to_be_visible()
   else:
    expect(candidate).to_have_count(0);expect(empty).to_be_visible();expect(main.get_by_role('link',name='Buka pembelian',exact=True)).to_be_visible();expect(main.locator('#field-invoiceNo')).to_have_count(0)
   self.stage='invoice navigation read-only witness';require(self.api('owner','finance','report')==before,'INVOICE_NAVIGATION_MUTATED_REPORT');require(self.api('owner','finance','invoices')['invoices']==invoices,'INVOICE_NAVIGATION_MUTATED_INVOICES')
  self.case(PLAN[2],invoice_candidates,p);p.context.close()
  p=self.page();b=self.page()
  def role_actions():
   # Create eligible PO through real API; then assert separate role permissions in direct UI.
   self.stage='synthetic purchase fixture';key=lambda:str(uuid.uuid4());po=self.api('BUY','inventory','purchase',{'commandId':key(),'supplierId':'supplier-demo','lines':[{'ingredientId':'rice','unit':'kg','qty':1,'unitCost':20000}]});self.api('owner','inventory','approve',{'commandId':key(),'orderId':po['id'],'version':1,'reason':'Synthetic QA41'});path='/owner/purchases/'+po['id'];receive=path+'/receive';review=path+'/review';before=next(x for x in self.api('owner','inventory','purchases')['orders'] if x['id']==po['id']);require(before['status']=='OPEN','PURCHASE_FIXTURE_NOT_OPEN')
   self.login(p,'INV',path);self.stage='inventory allowed purchase action';main=p.locator('main.ea166-ready');expect(main.get_by_role('heading',name='Detail pembelian',exact=True)).to_be_visible();action=main.locator('a[href="'+receive+'"]');expect(action).to_have_count(1);expect(action).to_be_visible();expect(action).to_have_text('Terima barang');expect(main.locator('.errorbox')).to_have_count(0)
   self.ready(p,receive);self.stage='inventory allowed receive form';expect(p.locator('main #field-ingredientId')).to_be_visible();expect(p.locator('main #field-qty')).to_be_visible();expect(p.locator('main').get_by_role('button',name='Catat penerimaan',exact=True)).to_be_visible();self.capture(p,'B16-01-inventory-receive-form')
   self.login(b,'BUY',path);self.stage='buyer purchase detail without restricted actions';bm=b.locator('main.ea166-ready');expect(bm.get_by_role('heading',name='Detail pembelian',exact=True)).to_be_visible();expect(bm.locator('.errorbox')).to_have_count(0);expect(bm.locator('a[href="'+receive+'"]')).to_have_count(0);expect(bm.locator('a[href="'+review+'"]')).to_have_count(0);expect(bm.get_by_role('link',name='Terima barang',exact=True)).to_have_count(0);expect(bm.get_by_role('link',name='Review pembelian',exact=True)).to_have_count(0)
   self.ready(b,receive);self.stage='buyer direct receive route denied';expect(bm.get_by_role('heading',name='Detail pembelian',exact=True)).to_be_visible();expect(bm.locator('.errorbox[role=alert]')).to_have_text('Operasi ditolak: NOT_FOUND_OR_TRUNCATED');expect(bm.locator('#field-ingredientId,#field-qty')).to_have_count(0);expect(bm.get_by_role('button',name='Catat penerimaan',exact=True)).to_have_count(0);self.capture(b,'B16-01-buyer-receive-denied')
   self.stage='purchase read-only witness';require(next(x for x in self.api('owner','inventory','purchases')['orders'] if x['id']==po['id'])==before,'PURCHASE_NAVIGATION_MUTATED_ORDER')
  self.case(PLAN[3],role_actions,p);p.context.close();b.context.close()
  p=self.page()
  def health():
   self.login(p,'owner','/owner/health');expect(p.get_by_role('heading',name='Kesehatan operasional')).to_be_visible();field=p.get_by_label('File laporan JSON');expect(field).to_be_visible();expect(p.get_by_text('Snapshot historis, bukan status live')).to_be_visible();# Format fixture only; not a real cold diagnostic.
   report={'status':'BLOCKED','code':'CHECKS_REQUIRE_REVIEW','scope':'COLD_SELECTED_OUTLET_HEALTH','checks':{'sqlite':{'status':'VERIFIED','code':'SQLITE_AND_SCOPE_OK'},'finance':{'status':'VERIFIED','code':'JOURNAL_AND_SUBLEDGER_CHECKS_OK','journalEntries':1},'inventory':{'status':'BLOCKED','code':'TRANSFER_DOCUMENT_MISMATCH'}}}
   field.set_input_files({'name':'synthetic-format.json','mimeType':'application/json','buffer':json.dumps(report).encode()});expect(p.get_by_role('heading',name='Memerlukan pemeriksaan')).to_be_visible();expect(p.get_by_text('TRANSFER_DOCUMENT_MISMATCH',exact=True)).to_be_visible();expect(p.get_by_text('Format laporan diterima. Sumber belum diautentikasi.')).to_be_visible();field.set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"secret":"QA20_DO_NOT_DISPLAY"}'});expect(p.get_by_text('Laporan ditolak.',exact=False)).to_be_visible();expect(p.get_by_text('TRANSFER_DOCUMENT_MISMATCH',exact=True)).to_have_count(0);expect(p.get_by_text('QA20_DO_NOT_DISPLAY',exact=False)).to_have_count(0);p.get_by_role('button',name='Bersihkan laporan').click();expect(p.get_by_text('Belum ada laporan dipilih.')).to_be_visible()
  self.case(PLAN[4],health,p);p.context.close();p=self.page()
  def buyer_denied():
   self.login(p,'BUY','/owner/purchases');self.ready(p,'/owner/health');expect(p.get_by_role('heading',name='Halaman tidak tersedia')).to_be_visible();expect(p.get_by_label('File laporan JSON')).to_have_count(0)
  self.case(PLAN[5],buyer_denied,p)
def main():
 ap=argparse.ArgumentParser();ap.add_argument('root',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True);q=BrowserQA(a.root,a.out,'browser20')
 try:
  with sync_playwright() as pw:
   try:q.open(pw);q.run_cases()
   except Exception as e:q.record('GROUP-START' if not q.rows else 'GROUP-ERROR','BLOCKED' if isinstance(e,Blocked) else 'FAIL',safe_error(e)+' at '+q.stage)
   finally:q.close()
 finally:
  for id in PLAN:
   if id not in {r['id'] for r in q.rows}:q.record(id,'BLOCKED','Group did not reach scenario')
 return 0 if all(r['status']=='PASS' for r in q.rows) and set(PLAN+['HOST-STOP'])<={r['id'] for r in q.rows} else 1
if __name__=='__main__':raise SystemExit(main())
