"""RC7 package/host gate, no app edits or live database access. No independent acceptance claims."""
import csv, json, os, shutil, subprocess, sys, tempfile, time, platform, uuid
from pathlib import Path
from regression_v4 import run_logged, counters, valid, sha, atomic_json
ROOT=Path(__file__).resolve().parent.parent
PLAN=[('rc1-host','qa/rc1-host.test.mjs'),('rc7-host','qa/rc7-host.test.mjs'),('deployment','app/tests/ea266-deployment.test.mjs'),('recovery','app/tests/ea272-recovery-security.test.mjs'),('finance','app/tests/ea278-finance-diagnostics.test.mjs'),('health','app/tests/ea284-health-diagnostics.test.mjs'),('migration','app/tests/migration.test.mjs'),('pilot-gate','app/tests/ea300-pilot-freeze.test.mjs'),('stabilization','app/tests/ea306-stabilization.test.mjs'),('distribution','app/tests/ea312-distribution.test.mjs')]
def main():
    out=ROOT/'RC7_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}'
    out.mkdir(parents=True); rows=[]; node=shutil.which('node'); env=dict(os.environ);env.pop('NODE_OPTIONS',None);env['TAVORA_IMAGE_PYTHON']=sys.executable
    runtime='NOT_RUN'; status='BLOCKED'
    def save(state):
        atomic_json(out/'summary.json',{'release':'RC7','state':state,'node':runtime,'platform':platform.platform(),'package_manifest_sha256':sha(ROOT/'RC7_PACKAGE_MANIFEST.json'),'source_manifest_sha256':sha(ROOT/'app/EA312_FILE_MANIFEST.json'),'planned_test_groups':len(PLAN),'results':rows,'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','release':'RC7','release_gate':'HOLD_INDEPENDENT_ACCEPTANCE','scope':'synthetic localhost, no commercial approval'})
        with (out/'summary.csv').open('w',newline='',encoding='utf-8-sig') as f:
            w=csv.DictWriter(f,fieldnames=['group','status','tests','pass','fail','cancelled','skipped','todo','exit','seconds','log','sha256']);w.writeheader();w.writerows(rows)
    def execute(label,argv,cwd,is_test=False):
        log=out/(label+'.log');print(label+' START',flush=True);special,rc,seconds=run_logged(argv,cwd,log,180,label,env=env)
        c=counters(log.read_text(encoding='utf8',errors='replace')) if is_test else {}
        state=special or ('PASS' if rc==0 and (not is_test or valid(c)) else 'FAIL' if rc!=0 or (c.get('fail') or 0)>0 else 'INCOMPLETE')
        rows.append({'group':label,'status':state,**c,'exit':rc,'seconds':seconds,'log':log.name,'sha256':sha(log)});save('RUNNING');print(f'{label} {state} {c.get("pass", "")}/{c.get("tests", "")} | {seconds}s',flush=True);return state
    save('RUNNING');print('Evidence: '+str(out),flush=True)
    try:
        if not node: raise RuntimeError('Node not found on PATH')
        runtime=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip();major,minor,*_=map(int,runtime.lstrip('v').split('.'));assert major==26 or (major==22 and minor>=13),'unsupported Node runtime'
        if execute('package',[node,'qa/verify_rc7.mjs'],ROOT)!='PASS':raise RuntimeError('package integrity')
        if execute('source',[node,'scripts/ea312-package-integrity.mjs','verify'],ROOT/'app')!='PASS':raise RuntimeError('source integrity')
        # Copy listed package bytes only, never copy demo-data, runtime outputs, or virtual environments.
        with tempfile.TemporaryDirectory(prefix='Tavora RC7 isolated ') as d:
            copy=Path(d);manifest=json.loads((ROOT/'RC7_PACKAGE_MANIFEST.json').read_text())
            for rel,info in manifest['files'].items():
                src=ROOT/rel;dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
                if sha(dst)!=info['sha256']:raise RuntimeError('copy integrity mismatch')
            shutil.copy2(ROOT/'RC7_PACKAGE_MANIFEST.json',copy/'RC7_PACKAGE_MANIFEST.json')
            if execute('copy',[node,'qa/verify_rc7.mjs'],copy)!='PASS':raise RuntimeError('copy integrity')
            for group,rel in PLAN:
                result=execute(group,[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',rel],copy,True)
                if result=='INTERRUPTED':raise KeyboardInterrupt
        status='PASS' if len(rows)==len(PLAN)+3 and all(r['status']=='PASS' for r in rows) else 'NON_PASS'
    except KeyboardInterrupt:status='INTERRUPTED'
    except (OSError,RuntimeError,ValueError,AssertionError,subprocess.SubprocessError) as e: print('Gate blocked: '+type(e).__name__+' '+str(e),flush=True)
    finally:save(status);print('FINAL '+status+' | independent UAT NOT_RUN | commercial release HOLD | '+str(out),flush=True)
    return 0 if status=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
