"""RC84: validate new source independently of historical FIX1 evidence; use disposable copy."""
import argparse,json,os,platform,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from regression_v4 import run_logged,counters,valid,sha,atomic_json
ROOT=Path(__file__).resolve().parent.parent
TARGET=['ops-workspace.test.mjs','shared-authority.test.mjs','cash-refund.test.mjs','merge-bill.test.mjs','waiter-draft.test.mjs','inventory.test.mjs','inventory-completion.test.mjs','finance.test.mjs','finance-completion.test.mjs','offline-allocation.test.mjs','offline-inventory.test.mjs','migration.test.mjs','unified.test.mjs','ea312-distribution.test.mjs']
def main():
    p=argparse.ArgumentParser();p.add_argument('--full',action='store_true');p.add_argument('--package-only',action='store_true');p.add_argument('--browser',action='store_true');a=p.parse_args();node=shutil.which('node');out=ROOT/'RC84_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);results=[];state='BLOCKED';nv='NOT_RUN';manifest=ROOT/'RC84_PACKAGE_MANIFEST.json';env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None)
    def save():atomic_json(out/'summary.json',{'release':'RC84','state':state,'node':nv,'platform':platform.platform(),'mode':'package' if a.package_only else 'full' if a.full else 'targeted','source_manifest_sha256':sha(ROOT/'app/EA312_FILE_MANIFEST.json') if (ROOT/'app/EA312_FILE_MANIFEST.json').is_file() else None,'package_manifest_sha256':sha(manifest) if manifest.is_file() else None,'results':results,'individual_tests_pass':sum((r.get('pass') or 0) for r in results if r['status']=='PASS'),'formal_acceptance':'NOT_RUN','independent_uat':'NOT_RUN','commercial_gate':'HOLD','business_date_scope':'EMPTY_OUTLET_OPT_IN_ONLY','reservation_scope':'LOCAL_SCHEDULING_AND_EXPLICIT_CASHIER_SEATING_NO_OVERRIDE','production_scope':'MATERIAL_ONLY_OR_PAID_EXPENSE_ABNORMAL_WASTE_V1','delivery_scope':'LOCAL_SIMULATOR_EXPLICIT_POS_ADMISSION_PROVIDER_UNVERIFIED','windows_browser_acceptance':'SEPARATE_GATE','browser_requested':a.browser})
    def run(label,argv,cwd,is_tap=False,timeout=180):
        log=out/(label+('.tap' if is_tap else '.log'));special,rc,sec=run_logged(argv,cwd,log,timeout,label,env=env);c=counters(log.read_text(encoding='utf8',errors='replace')) if is_tap else {};status=special or ('PASS' if rc==0 and (not is_tap or valid(c)) else 'FAIL');results.append({'group':label,'status':status,**c,'exit':rc,'seconds':sec,'log':log.name,'sha256':sha(log)});save();print(label,status,c,flush=True)
        if status=='INTERRUPTED':raise KeyboardInterrupt
        return status=='PASS'
    try:
        if not node:raise RuntimeError('Node unavailable')
        nv=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip()
        if not (nv.startswith('v26.') or nv.startswith('v22.') and int(nv.split('.')[1])>=13):raise RuntimeError('Unsupported Node version')
        if not run('PACKAGE',[node,'qa/verify_rc84.mjs'],ROOT):raise RuntimeError('Package verification failed')
        if not a.package_only:
            with tempfile.TemporaryDirectory(prefix='Tavora RC84 QA ') as tmp:
                copy=Path(tmp);files=json.loads(manifest.read_text(encoding='utf8'))['files']
                for rel in files:
                    src=ROOT/rel;dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
                shutil.copy2(manifest,copy/manifest.name)
                if not run('COPY',[node,'qa/verify_rc84.mjs'],copy):raise RuntimeError('Copy verification failed')
                if not run('SOURCE',[node,'scripts/ea312-package-integrity.mjs','verify'],copy/'app'):raise RuntimeError('Source verification failed')
                run('COSTING',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc84-costing.test.mjs'],copy,True)
                run('CROSS-MODULE',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc78-integration.test.mjs'],copy,True)
                run('DELIVERY',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc72-delivery.test.mjs'],copy,True)
                run('PRODUCTION',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc60-production.test.mjs'],copy,True)
                run('RESERVATIONS',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc54-reservations.test.mjs'],copy,True)
                run('CUTOVER-INTEGRITY',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc48-integrity.test.mjs'],copy,True)
                run('BUSINESS-INTEGRITY',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc42-business-integrity.test.mjs'],copy,True)
                run('BUSINESS-DATE',[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc36-business-date.test.mjs'],copy,True)
                if a.full:
                    suites=json.loads((copy/'app/scripts/beta-release-suites.json').read_text(encoding='utf8'));plan=[r for s in ['critical','media','extended'] for r in suites[s]];actual=sorted('tests/'+f.name for f in (copy/'app/tests').glob('*.test.mjs'))
                    if sorted(plan)!=actual or len(set(plan))!=len(plan):raise RuntimeError('Suite list mismatch')
                else:plan=['tests/'+r for r in TARGET]
                for n,rel in enumerate(plan,1):
                    print(f'[{n}/{len(plan)}] {rel}',flush=True);run('REG-'+Path(rel).stem,[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',rel],copy/'app',True)
                if a.browser:
                    run('BROWSER-RC78-SCENARIOS',[sys.executable,'-B',str(copy/'qa/rc78-browser.py'),str(copy/'app'),str(out/'browser')],copy,False,240)
                    report=out/'browser'/'summary.json'
                    if report.exists():
                        br=json.loads(report.read_text(encoding='utf8')); rows=br.get('results',[])
                        results[-1]['browser_counts']={k:sum(r.get('status')==k for r in rows) for k in ['PASS','FAIL','BLOCKED']}
                        results[-1]['browser_report_sha256']=sha(report)
                        if rows and any(r.get('status')=='BLOCKED' for r in rows) and not any(r.get('status')=='FAIL' for r in rows) and results[-1]['status']=='FAIL':results[-1]['status']='BLOCKED'
                        save()
        state='PASS' if results and all(r['status']=='PASS' for r in results) else 'NON_PASS'
    except KeyboardInterrupt:state='INTERRUPTED'
    except Exception as e:results.append({'group':'RUNNER','status':'BLOCKED','reason':str(e)});state='BLOCKED'
    finally:save();print('FINAL',state,'| commercial HOLD |',out,flush=True)
    return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
