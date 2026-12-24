import json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from rc114_handoff import ROOT, BASE, SOURCE, AuditError, gate, prepare_destination, classify, handoff, sha
class Handoff(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.d=Path(self.tmp.name);self.run=self.d/'run';self.run.mkdir();p=self.run/'PACKAGE.log';p.write_text(f"RC96 PACKAGE MATCH: {len(json.loads((ROOT/'RC96_PACKAGE_MANIFEST.json').read_text())['files'])} listed files; new source baseline. Byte integrity, not signature.\n");self.s={'release':'RC96','package_manifest_sha256':BASE,'source_manifest_sha256':SOURCE,'mode':'package','state':'PASS','browser_requested':False,'results':[{'group':'PACKAGE','status':'PASS','exit':0,'log':'PACKAGE.log','sha256':sha(p)}]};self.save()
 def tearDown(self):self.tmp.cleanup()
 def save(self):(self.run/'summary.json').write_text(json.dumps(self.s))
 def test_package_gate(self):self.assertEqual(gate({'checks':{k:{'status':'PASS'} for k in ['package','node_sqlite','package_disk','temp_disk','destination_disk']}},'package'),[])
 def test_full_requires_all_browsers(self):self.assertEqual(gate({'checks':{k:{'status':'PASS'} for k in ['package','node_sqlite','package_disk','temp_disk','destination_disk','pillow','chromium','firefox']}},'full'),['webkit'])
 def test_blocked_browser(self):self.assertIn('chromium',gate({'checks':{'chromium':{'status':'BLOCKED'}}},'full'))
 def test_no_overwrite(self):
  p=self.d/'existing';p.mkdir();(p/'keep').write_text('original')
  with self.assertRaises(FileExistsError):prepare_destination(ROOT,p)
  self.assertEqual((p/'keep').read_text(),'original')
 def test_no_output_in_package(self):
  with self.assertRaises(AuditError):prepare_destination(ROOT,ROOT/'forbidden-rc114-test')
 def test_missing_parent(self):
  with self.assertRaises(AuditError):prepare_destination(ROOT,self.d/'missing'/'output')
 def test_linked_parent(self):
  if not hasattr(Path,'symlink_to'):self.skipTest('no symlink support')
  p=self.d/'link'
  try:p.symlink_to(self.run,target_is_directory=True)
  except OSError:self.skipTest('symlink privilege unavailable')
  with self.assertRaises(AuditError):prepare_destination(ROOT,p/'output')
 def test_diagnostic_not_pass_certificate(self):self.assertEqual(classify(ROOT,self.run,'package',0)['classification'],'DIAGNOSTIC_ONLY')
 def test_mode_mismatch(self):
  with self.assertRaises(AuditError):classify(ROOT,self.run,'full',0)
 def test_exit_mismatch(self):
  with self.assertRaises(AuditError):classify(ROOT,self.run,'package',1)
 def test_browser_flag(self):
  self.s['browser_requested']=True;self.save()
  with self.assertRaises(AuditError):classify(ROOT,self.run,'package',0)
 def test_false_package_pass(self):
  p=self.run/'PACKAGE.log';p.write_text('not actual package check');self.s['results'][0]['sha256']=sha(p);self.save()
  with self.assertRaises(AuditError):classify(ROOT,self.run,'package',0)
 def test_tampered_log(self):
  (self.run/'PACKAGE.log').write_text('modified')
  with self.assertRaises(AuditError):classify(ROOT,self.run,'package',0)
 def test_precheck_blocks_before_staging(self):
  dest=self.d/'handoff'
  with patch('rc114_handoff.verify',return_value={'files':{}}),patch('rc114_handoff.preflight',return_value={'checks':{}}),patch('rc114_handoff.stage') as stage:
   r=handoff(ROOT,dest,'full');stage.assert_not_called()
  self.assertEqual(r['status'],'PRECHECK_BLOCKED');self.assertFalse(r['release_authorized']);self.assertTrue((dest/'handoff.json').exists());self.assertFalse((dest/'local-stage').exists())
if __name__=='__main__':unittest.main(verbosity=2)
