"""TAVORA FIX1 QA v13-v40. One launcher, isolated fixtures, prior evidence separate."""
import argparse,csv,json,os,platform,re,shutil,subprocess,sys,tempfile,time,importlib.metadata
from pathlib import Path
from regression_v4 import sha,atomic_json,stop_tree,counters,valid,run_logged
from coverage_v40 import report
VERSION='41.0'; EXPECTED='a98919bc87c2d249647dc6469fc56a7076152ef6bb7894d6edaf160afbafa91b'
PLAN={'v13':['A13-01','A13-02'],'v14':['A14-01','A14-02'],'v15':['A15-01','A15-02'],'v16':['A16-01','A16-02'],'v17':['A17-01'],'v18':['A18-01','A18-02'],'v19':['A19-01'],'browser20':['B13-01-cart-isolation','B15-01-receipt-paper-preview','B17-01-invoice-candidates','B16-01-purchase-role-actions','B18-01-health-invalid-replacement','B18-02-health-buyer-denial','HOST-STOP']}
PLAN.update({g:[f'A{n}-{i:02}' for i in range(1,count+1)] for g,n,count in [('v23',23,2),('v25',25,2),('v27',27,2),('v29',29,1),('v31',31,2),('v33',33,3),('v37',37,1)]})
PLAN.update(json.loads((Path(__file__).resolve().parent/'browser_plan_v40.json').read_text(encoding='utf8')))
RECHECK={'v28-charge':'tests/ea118-charge-config.test.mjs','v30-offline':'tests/ea260-offline-sync.test.mjs','v30-crash':'tests/poc.test.mjs','v38-migration':'tests/migration.test.mjs','v38-recovery':'tests/ea272-recovery-security.test.mjs'}
PLAN.update({g:[g+'-REGRESSION'] for g in RECHECK})

FILES=['run_qa_v41.py','browser_v40.py','browser_plan_v40.json','coverage_v40.py','regression_v4.py','acceptance_v40.mjs','browser_v41_procurement.py','scenarios_v12.py','coverage_v20.py','baseline_evidence.json']
def hashes(p):return {f.relative_to(p).as_posix():sha(f) for f in sorted(p.rglob('*')) if f.is_file()}
def browser_fp():
 paths=[]
 if os.getenv('CHROMIUM_PATH'):paths.append(Path(os.environ['CHROMIUM_PATH']))
 if os.name=='nt':
  for k in ['ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA']:
   if os.getenv(k):paths.append(Path(os.environ[k])/'Microsoft/Edge/Application/msedge.exe')
 else:paths.append(Path('/usr/bin/chromium'))
 try:
  from playwright.sync_api import sync_playwright
  with sync_playwright() as pw:paths.append(Path(pw.chromium.executable_path))
 except Exception:pass
 return {str(p):sha(p) for p in paths if p.is_file()}
def version_of(name):
 try:return importlib.metadata.version(name)
 except importlib.metadata.PackageNotFoundError:return 'NOT_INSTALLED'
def main():
 p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('--resume',action='store_true');p.add_argument('--groups',nargs='+',choices=PLAN);p.add_argument('--timeout',type=int,default=240);a=p.parse_args();kit=Path(__file__).resolve().parent;source=a.source.resolve();mp=source/'EA312_FILE_MANIFEST.json'
 if not mp.is_file() or sha(mp)!=EXPECTED:sys.exit('Select the exact EA312 NODE26_WEB_FIX1 source directory. Manifest mismatch.')
 if source==kit or source in kit.parents or kit in source.parents:sys.exit('Keep source and QA kit separate.')
 node=shutil.which('node');assert node,'Node not found';nv=subprocess.check_output([node,'-v'],text=True,timeout=20).strip()
 if not (re.match(r'^v26\.',nv) or (re.match(r'^v22\.',nv) and int(nv.split('.')[1])>=13)):sys.exit('Node 22.13+ (22.x) or Node 26 required.')
 if a.timeout<60:p.error('timeout must be >= 60 seconds')
 baseline=json.loads((kit/'baseline_evidence.json').read_text(encoding='utf-8'));assert baseline['manifest']==EXPECTED and sum(x['tests'] for x in baseline['regression'].values())==1234 and sum(len(x['checks']) for x in baseline['browser'].values())==63
 fp={'version':VERSION,'manifest':EXPECTED,'kit':{n:sha(kit/n) for n in FILES},'node':nv,'node_binary':sha(Path(node)),'python':sys.version,'python_path':sys.executable,'platform':platform.platform(),'browser':browser_fp(),'playwright':version_of('playwright'),'source':str(source),'timeout':a.timeout};env=os.environ.copy();env.pop('NODE_OPTIONS',None);env['TAVORA_IMAGE_PYTHON']=sys.executable
 results=kit/'QA_RESULTS_V41';results.mkdir(exist_ok=True);out=results/f'{time.strftime("%Y%m%d-%H%M%S")}-{os.getpid()}';out.mkdir();plan=a.groups or list(PLAN);assert len(plan)==len(set(plan));rows=[];previous={};prior=None
 if a.resume:
  for f in sorted(results.glob('*/summary.json'),reverse=True):
   try:
    old=json.loads(f.read_text(encoding='utf8'))
    if old.get('fingerprint')==fp:prior=f.parent;previous={g['group']:g for g in old['groups'] if g['status']=='PASS'};break
   except (OSError,ValueError,KeyError):continue
 def save(state):
  current={r['id']:r['status'] for g in rows for r in g['results'] if r['id']!='HOST-STOP'};counts={s:sum(r['status']==s for g in rows for r in g['results']) for s in ['PASS','FAIL','BLOCKED','TIMEOUT','INCOMPLETE','INTERRUPTED']};cov=report(source,out,baseline,current)
  atomic_json(out/'summary.json',{'runner_version':VERSION,'fingerprint':fp,'state':state,'planned_groups':plan,'planned_checks':sum(len(PLAN[g]) for g in plan),'groups':rows,'counts':counts,'coverage':cov,'historical_evidence':{'regression_tests_pass':1234,'regression_files_pass':122,'browser_host_checks_pass':63,'manifest':EXPECTED,'node':baseline['node'],'source_archive':baseline['regression_archive'],'note':'Previously observed, not re-executed or counted in this run; exact original archives verified during kit preparation.'},'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','release_gate':'HOLD_INDEPENDENT_ACCEPTANCE','scope_note':'PASS applies only to planned groups in this run; not formal acceptance or production release.'})
  with (out/'summary.csv.tmp').open('w',encoding='utf-8-sig',newline='') as f:
   w=csv.DictWriter(f,fieldnames=['group','id','status','detail','evidence']);w.writeheader()
   for g in rows:
    for r in g['results']:w.writerow({'group':g['group'],**{k:r.get(k,'') for k in ['id','status','detail','evidence']}})
  os.replace(out/'summary.csv.tmp',out/'summary.csv')
 save('RUNNING');print(f'TAVORA QA v41 | {nv} | {len(plan)} groups | {sum(len(PLAN[g]) for g in plan)} planned checks | {out}',flush=True);print('Prior 1234 regression + 63 browser/host checks retained as historical evidence, not rerun.',flush=True)
 try:
  with tempfile.TemporaryDirectory(prefix='Tavora QA40 isolated ') as tmp:
   root=Path(tmp)/'source';root.mkdir();verify=[node,'scripts/ea312-package-integrity.mjs','verify'];m=json.loads(mp.read_text(encoding='utf8'))
   for where,log in [(source,'source-integrity.log')]:
    special,rc,_=run_logged(verify,where,out/log,90,'source verify',env=env);assert not special and rc==0,'Source integrity failed'
   print('Copying manifest-listed source files...',flush=True)
   for rel,info in m['files'].items():
    src=source/rel;dst=root/rel;assert source in src.resolve().parents and root in dst.resolve().parents and not src.is_symlink() and src.is_file(),'Unsafe manifest path';assert src.stat().st_size==info['bytes'] and sha(src)==info['sha256'],'Source file mismatch';dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst);assert sha(dst)==info['sha256'],'Copy mismatch'
   shutil.copy2(mp,root/mp.name);special,rc,_=run_logged(verify,root,out/'copy-integrity.log',90,'copy verify',env=env);assert not special and rc==0,'Copy integrity failed';print(f'Integrity PASS: {len(m["files"])} files',flush=True)
   # Companion tests are only added AFTER verifying the disposable copy.
   companion=root/'tests/qa40-companion.mjs';assert not companion.exists();shutil.copy2(kit/'acceptance_v40.mjs',companion)
   for i,g in enumerate(plan,1):
    folder=out/g;old=previous.get(g);print(f'[{i}/{len(plan)}] {g} START',flush=True)
    if old and prior and (not g.startswith('browser') or (fp['browser'] and not g.startswith('browser36')))  and (prior/g).is_dir() and hashes(prior/g)==old.get('hashes') and {r['id'] for r in old['results']}==set(PLAN[g]) and len(old['results'])==len(PLAN[g]) and all(r['status']=='PASS' for r in old['results']):
     shutil.copytree(prior/g,folder);rows.append({**old,'resumed':True});save('RUNNING');print('Verified previous PASS reused',flush=True);continue
    folder.mkdir();cases=[]
    if g.startswith('browser'):
     if fp['playwright']=='NOT_INSTALLED':special,rc,sec='BLOCKED',None,0
     else:special,rc,sec=run_logged([sys.executable,'-u',str(kit/('browser_v41_procurement.py' if g=='browser20' else 'browser_v40.py')),str(root),str(folder)]+([] if g=='browser20' else [g]),root,folder/'runner.log',max(a.timeout,900 if g in ('browser21','browser22') else 480),g,env=env)
     try:cases=json.loads((folder/'summary.json').read_text(encoding='utf8'))['results']
     except (OSError,ValueError,KeyError):pass
     for r in cases:
      if r.get('status')=='PASS' and r.get('id')!='HOST-STOP' and (not r.get('evidence') or not (folder/r['evidence']).is_file()):r['status']='INCOMPLETE';r['detail']='Missing browser evidence'
     found={r['id'] for r in cases}
     for id in PLAN[g]:
      if id not in found:cases.append({'id':id,'status':'BLOCKED','detail':'No completed browser evidence','evidence':''})
    elif g in RECHECK:
     testfile=RECHECK[g];log=folder/'tests.tap';special,rc,sec=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',testfile],root,log,a.timeout,g,env=env);c=counters(log.read_text(encoding='utf8',errors='replace'));expected=baseline['regression'][testfile]['tests'];ok=not special and rc==0 and valid(c) and c['tests']==expected;cases=[{'id':PLAN[g][0],'status':'PASS' if ok else ('BLOCKED' if special else 'FAIL'),'detail':f'Recheck existing regression {testfile}; {c.get("pass")}/{expected} tests; NOT newly added assertions','evidence':'tests.tap'}]
    else:
     e={**env,'TAVORA_QA_GROUP':g};log=folder/'tests.tap';special,rc,sec=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',str(companion.relative_to(root))],root,log,a.timeout,g,env=e);raw=log.read_text(encoding='utf8',errors='replace');c=counters(raw);observed={}
     for match in re.finditer(r'^(ok|not ok) \d+ - (A(?:1[3-9]|2[3579]|3[137])-\d\d) ([^\r\n]+)',raw,re.M):observed[match[2]]=('PASS' if match[1]=='ok' and '# SKIP' not in match[3] and '# TODO' not in match[3] else 'FAIL',match[3])
     complete=rc==0 and valid(c) and c['tests']==len(PLAN[g]) and set(observed)==set(PLAN[g]);
     for id in PLAN[g]:
      s,detail=observed.get(id,('BLOCKED','No completed TAP result'));s=s if s!='PASS' or complete else 'INCOMPLETE';cases.append({'id':id,'status':s,'detail':detail,'evidence':'tests.tap'})
    if special:cases.append({'id':g+'-PROCESS','status':special,'detail':'Group did not complete normally','evidence':'runner.log' if g.startswith('browser') else 'tests.tap'})
    passed=not special and rc==0 and len(cases)==len(PLAN[g]) and {r['id'] for r in cases}==set(PLAN[g]) and all(r['status']=='PASS' for r in cases);status='PASS' if passed else ('TIMEOUT' if special=='TIMEOUT' else 'INTERRUPTED' if special=='INTERRUPTED' else 'FAIL' if any(r['status']=='FAIL' for r in cases) else 'BLOCKED' if any(r['status']=='BLOCKED' for r in cases) else 'INCOMPLETE');rows.append({'group':g,'status':status,'exit':rc,'seconds':sec,'results':cases,'hashes':hashes(folder),'resumed':False});save('RUNNING');print(f'[{i}/{len(plan)} | {i/len(plan):.0%} groups] {g}: {status} | {sum(r["status"]=="PASS" for r in cases)}/{len(cases)} | {sec}s',flush=True)
    if special=='INTERRUPTED':break
 except (OSError,AssertionError,subprocess.TimeoutExpired,KeyboardInterrupt) as err:
  print('Runner stopped: '+type(err).__name__+': '+str(err),flush=True);save('INTERRUPTED' if isinstance(err,KeyboardInterrupt) else 'BLOCKED');return 1
 final='PASS' if len(rows)==len(plan) and all(g['status']=='PASS' for g in rows) else 'NON_PASS';save(final);print(f'FINAL {final} | Evidence: {out}\nIndependent UAT and formal acceptance NOT_RUN. Release HOLD. Review logs/screenshots before sharing; do not share database or credentials.',flush=True);return 0 if final=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
