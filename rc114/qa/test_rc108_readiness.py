import json, tempfile, unittest, zipfile, hashlib, shutil
from pathlib import Path
from rc108_readiness import ROOT,BASE,SOURCE,AuditError,collect,export,verify_bundle,sha
from rc102_closeout import TAP,HIST_TAP
class Readiness(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.d=Path(self.tmp.name);self.run=self.d/'run';self.run.mkdir();self.dest=self.d/'diagnostic.zip'
        self.log=self.run/'PACKAGE.log';self.log.write_text('synthetic fixture only');self.s={'release':'RC96','package_manifest_sha256':BASE,'source_manifest_sha256':SOURCE,'mode':'full','state':'BLOCKED','results':[{'group':'PACKAGE','status':'FAIL','log':'PACKAGE.log','sha256':sha(self.log)},{'group':'RUNNER','status':'BLOCKED'}]};self.save()
    def tearDown(self):self.tmp.cleanup()
    def save(self): (self.run/'summary.json').write_text(json.dumps(self.s))
    def test_diagnostic_export(self):
        (self.run/'private.sqlite').write_bytes(b'never export');(self.run/'screenshot.png').write_bytes(b'never export');r=export(ROOT,self.run,self.dest);self.assertEqual(r['classification'],'DIAGNOSTIC_ONLY');self.assertFalse(r['release_authorized']);self.assertEqual(verify_bundle(ROOT,self.dest)['files'],2)
        with zipfile.ZipFile(self.dest) as z:self.assertEqual(set(z.namelist()),{'summary.json','PACKAGE.log','EVIDENCE_MANIFEST.json'})
    def test_full_pass_roundtrip_fixture(self):
        # Adapt historical evidence only inside disposable unit-test fixture. Not a new run.
        shutil.rmtree(self.run);shutil.copytree(ROOT/'release/rc96/evidence/validated-run',self.run)
        p=self.run/'summary.json';s=json.loads(p.read_text());s['package_manifest_sha256']=BASE;s['source_manifest_sha256']=SOURCE
        count=len(json.loads((ROOT/'RC96_PACKAGE_MANIFEST.json').read_text())['files'])
        for row in s['results']:
            if row['group'] in ('PACKAGE','COPY'):
                log=self.run/row['log'];log.write_text(f'RC96 PACKAGE MATCH: {count} listed files; new source baseline. Byte integrity, not signature.\n');row['sha256']=sha(log)
        p.write_text(json.dumps(s))
        with self.assertRaises(AuditError):collect(ROOT,self.run)
        source_count=len(json.loads((ROOT/'app/EA312_FILE_MANIFEST.json').read_text())['files'])
        for row in s['results']:
            log=self.run/row['log']
            if row['group'] in ('SOURCE','SOURCE-AFTER'):
                body=json.loads(log.read_text());body['files']=source_count;log.write_text(json.dumps(body));row['sha256']=sha(log)
            elif row['group']=='FULL':
                old=HIST_TAP['FULL'];current=TAP['FULL'];raw=log.read_text()
                for key in ('tests','pass'):
                    raw=raw.replace(f'# {key} {old}\n',f'# {key} {current}\n');row[key]=current
                log.write_text(raw);row['sha256']=sha(log)
        s['individual_tests_pass']=sum(TAP.values())
        p.write_text(json.dumps(s));r=export(ROOT,self.run,self.dest)
        self.assertEqual(r['classification'],'FULL_RUN_ARTIFACTS_CONSISTENT');self.assertFalse(r['release_authorized']);self.assertEqual(verify_bundle(ROOT,self.dest)['classification'],r['classification'])
    def test_old_package(self):
        self.s['package_manifest_sha256']='0'*64;self.save()
        with self.assertRaises(AuditError):collect(ROOT,self.run)
    def test_changed_log(self):
        self.log.write_text('changed')
        with self.assertRaises(AuditError):collect(ROOT,self.run)
    def test_duplicate_group(self):
        self.s['results'].append(self.s['results'][0]);self.save()
        with self.assertRaises(AuditError):collect(ROOT,self.run)
    def test_path_traversal(self):
        self.s['results'][0]['log']='../private';self.save()
        with self.assertRaises(AuditError):collect(ROOT,self.run)
    def test_fake_full_pass(self):
        self.s['state']='PASS';self.save()
        with self.assertRaises((AuditError,KeyError)):collect(ROOT,self.run)
    def test_no_overwrite(self):
        self.dest.write_bytes(b'keep')
        with self.assertRaises(AuditError):export(ROOT,self.run,self.dest)
        self.assertEqual(self.dest.read_bytes(),b'keep')
    def test_unlisted_member(self):
        export(ROOT,self.run,self.dest)
        with zipfile.ZipFile(self.dest,'a') as z:z.writestr('private.sqlite',b'not allowed')
        with self.assertRaises(AuditError):verify_bundle(ROOT,self.dest)
    def test_mutated_content(self):
        export(ROOT,self.run,self.dest);new=self.d/'changed.zip'
        with zipfile.ZipFile(self.dest) as src,zipfile.ZipFile(new,'w') as dst:
            for k in src.namelist():dst.writestr(k,b'changed' if k=='PACKAGE.log' else src.read(k))
        with self.assertRaises(AuditError):verify_bundle(ROOT,new)
    def test_wrong_classification(self):
        export(ROOT,self.run,self.dest);new=self.d/'changed.zip'
        with zipfile.ZipFile(self.dest) as src,zipfile.ZipFile(new,'w') as dst:
            for k in src.namelist():
                b=src.read(k)
                if k=='EVIDENCE_MANIFEST.json':m=json.loads(b);m['classification']='FULL_RUN_ARTIFACTS_CONSISTENT';b=json.dumps(m)
                dst.writestr(k,b)
        with self.assertRaises(AuditError):verify_bundle(ROOT,new)
    def test_browser_report_hash(self):
        self.s['results'].insert(1,{'group':'BROWSER-CORE-shift','log':'BROWSER-CORE-shift.log','sha256':sha(self.log),'browser_report_sha256':'0'*64});(self.run/'BROWSER-CORE-shift.log').write_bytes(self.log.read_bytes());p=self.run/'browser/CORE-shift/summary.json';p.parent.mkdir(parents=True);p.write_text('{}');self.save()
        with self.assertRaises(AuditError):collect(ROOT,self.run)
if __name__=='__main__':unittest.main(verbosity=2)
