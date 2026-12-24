import unittest
from rc96_report import validate_browser_report as check
class TestReport(unittest.TestCase):
 def setUp(self): self.ids=['A','B','HOST-STOP'];self.rows=[{'id':i,'status':'PASS'} for i in self.ids]
 def test_complete(self): self.assertTrue(check(self.rows,self.ids)['all_pass'])
 def test_missing(self): self.assertEqual(check(self.rows[:-1],self.ids)['missing'],['HOST-STOP'])
 def test_duplicate(self): self.assertEqual(check(self.rows+[self.rows[0]],self.ids)['duplicate'],['A'])
 def test_unexpected(self): self.assertEqual(check(self.rows+[{'id':'X','status':'PASS'}],self.ids)['unexpected'],['X'])
 def test_failed(self): self.rows[0]['status']='FAIL';self.assertFalse(check(self.rows,self.ids)['all_pass'])
 def test_blocked(self): self.rows[0]['status']='BLOCKED';self.assertFalse(check(self.rows,self.ids)['all_pass'])
 def test_invalid(self): self.rows[0]['status']='SKIP';self.assertTrue(check(self.rows,self.ids)['invalid'])
if __name__=='__main__':unittest.main(verbosity=2)
