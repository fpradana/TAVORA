"""Isolated local synthetic QA handoff. Never authorizes release or exports raw data automatically."""
import argparse, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
from rc102_closeout import ROOT, BASE, SOURCE, AuditError, require, safe_file, verify_manifest, sha
from rc108_readiness import preflight, collect
from regression_v4 import atomic_json
ANCHOR='e57933f044ef0eff3100be78b207ed05bd7a7f28e785c952c2e82457da1b48ca'

def verify(root):
    old=verify_manifest(root,'RC108_PACKAGE_MANIFEST.json',ANCHOR)
    new=verify_manifest(root,'RC114_PACKAGE_MANIFEST.json')
    require(new['release']=='TAVORA BETA 0.1 RC114' and all(new['files'].get(k)==v for k,v in old['files'].items()),'RC108 baseline changed')
    require(new['files'].get('RC108_PACKAGE_MANIFEST.json',{}).get('sha256')==ANCHOR,'RC108 anchor missing')
    return new

def prepare_destination(root,dest):
    dest=dest.absolute()
    require(dest.parent.is_dir(),'destination parent must exist')
    for p in [dest.parent,*dest.parent.parents]:
        require(not p.is_symlink() and not getattr(p,'is_junction',lambda:False)(),'linked destination parent')
    dest=dest.resolve()
    require(dest!=root.resolve() and root.resolve() not in dest.parents,'destination must be outside package')
    dest.mkdir(exist_ok=False)
    return dest

def gate(pre,mode):
    required={'package','node_sqlite','package_disk','temp_disk','destination_disk'}
    if mode=='full': required|={'pillow','chromium','firefox','webkit'}
    return sorted(k for k in required if pre.get('checks',{}).get(k,{}).get('status')!='PASS')

def stage(root,dest):
    m=verify_manifest(root,'RC96_PACKAGE_MANIFEST.json',BASE)
    for rel in m['files']:
        p=dest/rel;p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(safe_file(root,rel),p)
    shutil.copy2(root/'RC96_PACKAGE_MANIFEST.json',dest/'RC96_PACKAGE_MANIFEST.json')
    verify_manifest(dest,'RC96_PACKAGE_MANIFEST.json',BASE)

def classify(root,run,mode,exit_code):
    files,classification=collect(root,run)
    s=json.loads(files['summary.json'].read_text(encoding='utf-8'))
    require(s['mode']==mode,'runner mode mismatch')
    require(type(s.get('browser_requested')) is bool and s['browser_requested']==(mode=='full'),'runner browser flag mismatch')
    require((exit_code==0)==(s['state']=='PASS'),'runner exit and summary disagree')
    if mode=='full' and s['state']=='PASS':require(classification=='FULL_RUN_ARTIFACTS_CONSISTENT','full audit incomplete')
    if mode=='package' and s['state']=='PASS':
        rows=s['results'];require(len(rows)==1 and rows[0]['group']=='PACKAGE' and rows[0]['status']=='PASS' and type(rows[0].get('exit')) is int and rows[0]['exit']==0,'invalid package-only result')
        count=len(json.loads((root/'RC96_PACKAGE_MANIFEST.json').read_text(encoding='utf-8'))['files'])
        require(files['PACKAGE.log'].read_text(encoding='utf-8').strip()==f'RC96 PACKAGE MATCH: {count} listed files; new source baseline. Byte integrity, not signature.','package-only log mismatch')
    return {'classification':classification,'runner_state':s['state'],'runner_exit':exit_code,'summary_sha256':sha(files['summary.json']),'evidence_files':len(files)}

def handoff(root,destination,mode,concurrency=2):
    m=verify(root)
    out=prepare_destination(root,destination)
    result={'release':'RC114','mode':mode,'status':'STARTED','package_files':len(m['files']),'package_manifest_sha256':sha(root/'RC114_PACKAGE_MANIFEST.json'),'source_manifest_sha256':SOURCE,'commercial_gate':'HOLD','formal_acceptance':'NOT_RUN','independent_uat':'NOT_RUN','release_authorized':False}
    def save():atomic_json(out/'handoff.json',result)
    save()
    try:
        pre=preflight(root,browsers=mode=='full')
        free=shutil.disk_usage(out).free;budget=max(1024**3,3*sum(x['bytes'] for x in m['files'].values()))
        pre['checks']['destination_disk']={'status':'PASS' if free>=budget else 'BLOCKED','free_bytes':free,'advisory_minimum_bytes':budget}
        if free<budget:pre['status']='BLOCKED'
        atomic_json(out/'preflight.json',pre)
        result['preflight_sha256']=sha(out/'preflight.json');result['blocked_prerequisites']=gate(pre,mode)
        if result['blocked_prerequisites']:
            result['status']='PRECHECK_BLOCKED';return result
        # Separate persistent staging from source and preserve artifacts on interruption.
        # It contains only verified release files; do not share it as evidence.
        work=out/'local-stage';work.mkdir();stage(root,work)
        # The inner runner independently creates its own manifest-only temporary copy.
        env=dict(os.environ);env.pop('NODE_OPTIONS',None)
        args=[sys.executable,'-B','-u',str(work/'qa/run_rc96.py')]
        args+=['--package-only'] if mode=='package' else ['--full','--browser','--concurrency',str(concurrency)]
        result['status']='RUNNING';save();print('Running isolated RC96 validation; progress log:',out/'runner-console.log',flush=True)
        with (out/'runner-console.log').open('xb') as log:
            rc=subprocess.run(args,cwd=work,stdout=log,stderr=subprocess.STDOUT,env=env).returncode
        runs=work/'RC96_VALIDATION_RESULTS'
        entries=list(runs.iterdir()) if runs.is_dir() else []
        require(len(entries)==1 and entries[0].is_dir() and not entries[0].is_symlink(),'expected exactly one isolated run')
        # Move complete raw results locally; exporter remains explicit, never automatic.
        target=out/'runner-results';entries[0].rename(target)
        result.update(classify(root,target,mode,rc));result['runner_results']='runner-results'
        result['status']='PACKAGE_CHECK_ONLY' if mode=='package' and rc==0 else 'REVIEW_REQUIRED' if mode=='full' and rc==0 else 'RUN_NON_PASS'
        # Remove only the stage this process created, only after validated evidence capture.
        shutil.rmtree(work)
    except KeyboardInterrupt:
        result['status']='INTERRUPTED';result['note']='Keep local-stage and raw evidence for review.'
    except (OSError,ValueError,KeyError,TypeError,subprocess.SubprocessError) as e:
        result['status']='INVALID_OR_BLOCKED';result['error']=str(e)
    finally:save()
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);p.add_argument('--mode',choices=['package','full'],default='full');p.add_argument('--concurrency',type=int,choices=[1,2,3,4],default=2);p.add_argument('--confirm-synthetic',action='store_true',required=True);a=p.parse_args()
    try:r=handoff(ROOT,a.destination,a.mode,a.concurrency)
    except (OSError,ValueError,KeyError,TypeError) as e:r={'status':'INVALID_OR_BLOCKED','error':str(e),'release_authorized':False}
    print(json.dumps(r,indent=2));return 0 if r['status'] in ('PACKAGE_CHECK_ONLY','REVIEW_REQUIRED') else 2 if r['status'] in ('PRECHECK_BLOCKED','RUN_NON_PASS','INTERRUPTED') else 1
if __name__=='__main__':sys.exit(main())
