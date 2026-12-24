import csv,json,shutil,tempfile,unittest
from pathlib import Path
from rc102_closeout import *
class Closeout(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.d=Path(self.tmp.name);self.run=self.d/'run';shutil.copytree(ROOT/'release/rc96/evidence/validated-run',self.run);self.u=self.d/'uat'
    def tearDown(self): self.tmp.cleanup()
    def change(self,fn):
        p=self.run/'summary.json';s=readj(p);fn(s);p.write_text(json.dumps(s),encoding='utf8')
    def reject(self):
        with self.assertRaises((AuditError,ValueError,KeyError)):audit_run(ROOT,self.run,True)
    def test_historical(self): self.assertEqual(audit_run(ROOT,self.run,True)['tests'],1294)
    def test_historical_not_current(self):
        with self.assertRaises(AuditError):audit_run(ROOT,self.run)
    def test_missing_group(self): self.change(lambda s:s['results'].pop());self.reject()
    def test_duplicate_group(self): self.change(lambda s:s['results'].append(s['results'][0]));self.reject()
    def test_wrong_source(self): self.change(lambda s:s.update(source_manifest_sha256='0'*64));self.reject()
    def test_wrong_total(self): self.change(lambda s:s.update(individual_tests_pass=1295));self.reject()
    def test_bad_log_hash(self): (self.run/'FULL.tap').write_text('bad');self.reject()
    def test_rehashed_bad_tap(self):
        p=self.run/'FULL.tap';p.write_text(p.read_text().replace('# pass 1234','# pass 1233'));self.change(lambda s:next(r for r in s['results'] if r['group']=='FULL').update(sha256=sha(p)));self.reject()
    def test_missing_log(self): (self.run/'HOST.tap').unlink();self.reject()
    def test_fake_browser_flag(self): self.change(lambda s:s.update(browser_requested=True));self.reject()
    def test_nonpass(self): self.change(lambda s:s.update(state='NON_PASS'));self.reject()
    def browser_fixture(self):
        # Deliberately fabricated fixture confined to temporary unit-test storage.
        def setup(s):
            s['browser_requested']=True
            rows=[]
            for label,item in plan(ROOT).items():
                g='BROWSER-'+label; log=self.run/(g+'.log');log.write_text('unit test fixture')
                dest=self.run/'browser'/label;dest.mkdir(parents=True)
                rr=[{'id':i,'status':'PASS'} for i in item['ids']];rp=dest/'summary.json';rp.write_text(json.dumps({'results':rr}))
                rows.append({'group':g,'status':'PASS','exit':0,'log':log.name,'sha256':sha(log),'browser_report_sha256':sha(rp),'browser_coverage':validate_browser_report(rr,item['ids']),'browser_counts':{'PASS':len(rr),'FAIL':0,'BLOCKED':0}})
            s['results'][-1:-1]=rows
        self.change(setup)
    def test_browser_fixture_complete(self):
        self.browser_fixture();v=audit_run(ROOT,self.run,True);self.assertEqual(v['browser_entries'],142);self.assertFalse(v['windows_node26_reported'])
    def test_browser_hash_changed(self):
        self.browser_fixture();p=next((self.run/'browser').glob('*/summary.json'));p.write_text('{}');self.reject()
    def test_browser_shutdown_missing(self):
        self.browser_fixture();label=next(iter(plan(ROOT)));p=self.run/'browser'/label/'summary.json';rows=readj(p)['results'];rows=[r for r in rows if r['id']!='HOST-STOP'];p.write_text(json.dumps({'results':rows}));self.change(lambda s:next(r for r in s['results'] if r['group']=='BROWSER-'+label).update(browser_report_sha256=sha(p)));self.reject()
    def test_browser_counts_wrong(self):
        self.browser_fixture();self.change(lambda s:next(r for r in s['results'] if r['group'].startswith('BROWSER-')).update(browser_counts={'PASS':999,'FAIL':0,'BLOCKED':0}));self.reject()
    def test_uat_empty(self):
        init_uat(ROOT,self.u);v=audit_uat(ROOT,self.u);self.assertEqual(v['required_counts']['NOT_RUN'],60);self.assertFalse(v['all_required_reported_pass'])
    def edit_uat(self,fn):
        p=self.u/'pilot.csv';
        with p.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
        fn(rows)
        with p.open('w',encoding='utf-8-sig',newline='') as f:w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
    def test_uat_missing(self):
        init_uat(ROOT,self.u);self.edit_uat(lambda r:r.pop());
        with self.assertRaises(AuditError):audit_uat(ROOT,self.u)
    def test_uat_changed_expected(self):
        init_uat(ROOT,self.u);self.edit_uat(lambda r:r[0].update(expected='anything'))
        with self.assertRaises(AuditError):audit_uat(ROOT,self.u)
    def test_uat_pass_no_evidence(self):
        init_uat(ROOT,self.u);self.edit_uat(lambda r:r[0].update(status='PASS'))
        with self.assertRaises(AuditError):audit_uat(ROOT,self.u)
    def test_uat_one_evidence(self):
        init_uat(ROOT,self.u);p=self.u/'evidence'/'synthetic.txt';p.write_text('synthetic fixture only');self.edit_uat(lambda r:r[0].update(status='PASS',actual='fixture',severity='NONE',browser_os='fixture',tester='fixture',date='2026-12-15',evidence_file='evidence/synthetic.txt',evidence_sha256=sha(p)));v=audit_uat(ROOT,self.u);self.assertEqual(v['required_counts']['PASS'],1);self.assertFalse(v['all_required_reported_pass']);p.write_text('changed')
        with self.assertRaises(AuditError):audit_uat(ROOT,self.u)
    def test_path_traversal(self):
        with self.assertRaises(AuditError):safe_file(self.d,'../secret')
    def test_uat_wrong_binding(self):
        init_uat(ROOT,self.u);(self.u/'binding.json').write_text('{}')
        with self.assertRaises(AuditError):audit_uat(ROOT,self.u)
    def test_existing_uat_not_overwritten(self):
        init_uat(ROOT,self.u)
        with self.assertRaises(AuditError):init_uat(ROOT,self.u)
if __name__=='__main__':unittest.main(verbosity=2)
