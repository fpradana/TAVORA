"""RC96 consolidated local synthetic beta validation; separate acceptance gates."""
import argparse,json,os,platform,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from rc96_report import validate_browser_report
from regression_v4 import run_logged,counters,valid,sha,atomic_json
ROOT=Path(__file__).resolve().parent.parent
BROWSER_RCS=[12,15,42,48,54,60,66,72,78,90]
CORE_BROWSER_GROUPS=['shift','workflow','negative','recovery','management','visual']
FULL_EXPECTED=1236
def main():
 p=argparse.ArgumentParser();p.add_argument('--package-only',action='store_true');p.add_argument('--full',action='store_true');p.add_argument('--browser',action='store_true');p.add_argument('--concurrency',type=int,choices=[1,2,3,4],default=2);a=p.parse_args();
 if a.package_only and (a.full or a.browser):p.error('--package-only cannot be combined with --full or --browser')
 out=ROOT/'RC96_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);manifest=ROOT/'RC96_PACKAGE_MANIFEST.json';node=shutil.which('node');nv='NOT_RUN';results=[];state='BLOCKED';env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None)
 def save():atomic_json(out/'summary.json',{'release':'RC96','state':state,'node':nv,'platform':platform.platform(),'mode':'package' if a.package_only else 'full' if a.full else 'extended','browser_requested':a.browser,'package_manifest_sha256':sha(manifest) if manifest.is_file() else None,'source_manifest_sha256':sha(ROOT/'app/EA312_FILE_MANIFEST.json'),'results':results,'individual_tests_pass':sum(r.get('pass',0) or 0 for r in results if r['status']=='PASS'),'formal_acceptance':'NOT_RUN','independent_uat':'NOT_RUN','commercial_gate':'HOLD','scope':'LOCAL_SYNTHETIC_ONLY; no migration, real delivery, or physical hardware certification'})
 def run(label,argv,cwd,expected=None,timeout=180,report=None,expected_ids=None):
  log=out/(label+('.tap' if expected else '.log'));special,rc,sec=run_logged(argv,cwd,log,timeout,label,env=env);c=counters(log.read_text(encoding='utf8',errors='replace')) if expected else {};status=special or ('PASS' if rc==0 and (not expected or valid(c) and c['tests']==expected) else 'FAIL');r={'group':label,'status':status,**c,'exit':rc,'seconds':sec,'log':log.name,'sha256':sha(log)}
  if report:
   try:
    rows=json.loads(report.read_text(encoding='utf8'))['results'];r['browser_report_sha256']=sha(report)
    coverage=validate_browser_report(rows,expected_ids);r['browser_coverage']=coverage
    r['browser_counts']={k:sum(isinstance(x,dict) and x.get('status')==k for x in rows) for k in ['PASS','FAIL','BLOCKED']}
    if r['status']=='PASS' and not coverage['all_pass']:r['status']='NON_PASS'
    if r['status']=='FAIL' and r['browser_counts']['BLOCKED'] and not r['browser_counts']['FAIL']:r['status']='BLOCKED'
   except (OSError,ValueError,KeyError,TypeError):r['status']='NON_PASS' if r['status']=='PASS' else r['status'];r['browser_report_error']='MISSING_OR_INVALID'
  results.append(r);save();print(label,r['status'],c,flush=True)
  if status=='INTERRUPTED':raise KeyboardInterrupt
  return r['status']=='PASS'
 try:
  if not node:raise RuntimeError('Node unavailable')
  nv=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip()
  if not (nv.startswith('v26.') or nv.startswith('v22.') and int(nv.split('.')[1])>=13):raise RuntimeError('Unsupported Node version')
  if not run('PACKAGE',[node,'qa/verify_rc96.mjs'],ROOT):raise RuntimeError('Package verification failed')
  if not a.package_only:
   with tempfile.TemporaryDirectory(prefix='Tavora RC96 QA ') as tmp:
    copy=Path(tmp);files=json.loads(manifest.read_text(encoding='utf8'))['files']
    for rel in files:
     src=ROOT/rel;dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
    shutil.copy2(manifest,copy/manifest.name)
    if not run('COPY',[node,'qa/verify_rc96.mjs'],copy):raise RuntimeError('Copy verification failed')
    if not run('SOURCE',[node,'scripts/ea312-package-integrity.mjs','verify'],copy/'app'):raise RuntimeError('Source verification failed')
    extended=json.loads((copy/'qa/rc90-extended-suites.json').read_text(encoding='utf8'))['files'];assert len(extended)==len(set(extended))==10
    cmd=[node,'--experimental-strip-types','--test','--test-reporter=tap'];run('EXTENDED',cmd+['--test-concurrency=1']+['qa/'+x for x in extended],copy,57,360)
    run('HOST',cmd+['qa/rc96-host.test.mjs'],copy,3,120)
    run('REPORT-VALIDATOR',[sys.executable,'-B',str(copy/'qa/test_rc96_report.py')],copy,timeout=30)
    if a.full:
     suites=json.loads((copy/'app/scripts/beta-release-suites.json').read_text(encoding='utf8'));plan=[r for s in ['critical','media','extended'] for r in suites[s]];actual=sorted('tests/'+f.name for f in (copy/'app/tests').glob('*.test.mjs'))
     if sorted(plan)!=actual or len(set(plan))!=len(plan) or len(plan)!=122:raise RuntimeError('Suite list mismatch')
     run('FULL',cmd+[f'--test-concurrency={a.concurrency}']+plan,copy/'app',FULL_EXPECTED,900)
    if a.browser:
     bplan=json.loads((copy/'qa/rc96-browser-plan.json').read_text(encoding='utf8'))
     for label,item in bplan.items():
      dest=out/'browser'/label;run('BROWSER-'+label,[sys.executable,'-B',str(copy/'qa'/item['script']),str(copy/'app'),str(dest),*item['args']],copy,timeout=360,report=dest/'summary.json',expected_ids=item['ids'])
    run('SOURCE-AFTER',[node,'scripts/ea312-package-integrity.mjs','verify'],copy/'app')
  state='PASS' if results and all(r['status']=='PASS' for r in results) else 'NON_PASS'
 except KeyboardInterrupt:state='INTERRUPTED'
 except Exception as e:results.append({'group':'RUNNER','status':'BLOCKED','reason':str(e)});state='BLOCKED'
 finally:save();print('FINAL',state,'| commercial HOLD |',out,flush=True)
 return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
