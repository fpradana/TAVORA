"""Final synthetic distribution validation. Prior source bytes and acceptance gates unchanged."""
import argparse,csv,json,os,platform,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from regression_v4 import run_logged,counters,valid,sha,atomic_json
from run_rc12 import PRIOR, NEW as RC12_NEW
ROOT=Path(__file__).resolve().parent.parent
NEW=[(n,'app/tests/'+n+'.test.mjs') for n in ['ea33-catalog-photo-order','customer-beta','transfer-approval','workspace-poll','ea106-receipt-preferences','ea290-health-report','ea296-invoice-worklist','owner-web']]
# Deduplicate only exact group labels; older tests remain preserved.
BROWSER=['RC15-B01-journal-export','RC15-B02-invoice-filter-totals','RC15-B03-invoice-partial-paid','RC15-B04-local-only-network','HOST-STOP']
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--mode',choices=['full','package','browser','gap'],default='full');args=ap.parse_args()
    plan=PRIOR+RC12_NEW+NEW if args.mode=='full' else NEW if args.mode=='gap' else []; browser=2 if args.mode=='full' else int(args.mode!='package')
    out=ROOT/'RC15_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);rows=[];node=shutil.which('node');env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None);runtime='NOT_RUN';state='BLOCKED'
    def save(state):
        atomic_json(out/'summary.json',{'release':'RC15','mode':args.mode,'state':state,'node':runtime,'platform':platform.platform(),'package_manifest_sha256':sha(ROOT/'RC15_PACKAGE_MANIFEST.json'),'source_manifest_sha256':sha(ROOT/'app/EA312_FILE_MANIFEST.json'),'planned_groups':3+len(plan)+int(browser),'results':rows,'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','release_gate':'HOLD_INDEPENDENT_ACCEPTANCE','scope':'synthetic localhost only; PASS never authorizes release'})
        fields=['group','status','tests','pass','fail','cancelled','skipped','todo','exit','seconds','log','sha256']
        temp=out/'summary.csv.tmp'
        with temp.open('w',encoding='utf-8-sig',newline='') as f:
            w=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');w.writeheader();w.writerows(rows)
        os.replace(temp,out/'summary.csv')
    def execute(label,argv,cwd,kind='host'):
        print(f'{len(rows)+1}/{3+len(plan)+int(browser)} {label} START',flush=True);log=out/(label+'.log');special,rc,sec=run_logged(argv,cwd,log,240 if kind=='browser' else 180,label,env=env);c=counters(log.read_text(encoding='utf8',errors='replace')) if kind=='tap' else {};extra={}
        if kind=='browser':
            path=out/label/'summary.json'
            try:
                r=json.loads(path.read_text(encoding='utf8'))['results'];expected=set(BROWSER if label=='browser' else ['RC12-B01-journal-keyboard','RC12-B02-health-real-file','RC12-B03-health-oversize','HOST-STOP']);ids=[x['id'] for x in r];pass_all=len(ids)==len(expected) and set(ids)==expected and all(x['status']=='PASS' for x in r);c={'tests':len(r),'pass':sum(x['status']=='PASS' for x in r),'fail':sum(x['status']=='FAIL' for x in r)};extra={'browser_results':r,'evidence':{p.relative_to(out).as_posix():sha(p) for p in (out/label).rglob('*') if p.is_file()}};result='PASS' if rc==0 and pass_all else ('BLOCKED' if not c['fail'] and any(x['status']=='BLOCKED' for x in r) else 'FAIL' if c['fail'] else 'INCOMPLETE')
            except (OSError,ValueError,KeyError,TypeError):result='BLOCKED' if rc!=0 else 'INCOMPLETE'
        else:result='PASS' if rc==0 and (kind!='tap' or valid(c)) else 'FAIL' if rc!=0 or (c.get('fail') or 0)>0 else 'INCOMPLETE'
        status=special or result;rows.append({'group':label,'status':status,**c,'exit':rc,'seconds':sec,'log':log.name,'sha256':sha(log),**extra});save('RUNNING');print(f'{label} {status} {c.get("pass", "")}/{c.get("tests", "")} | {sec}s',flush=True);return status
    save('RUNNING');print('Evidence: '+str(out),flush=True)
    try:
        if not node:raise RuntimeError('Node not found on PATH')
        runtime=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip();major,minor,*_=map(int,runtime.lstrip('v').split('.'));assert major==26 or (major==22 and minor>=13),'Unsupported Node'
        if execute('package',[node,'qa/verify_rc15.mjs'],ROOT)!='PASS':raise RuntimeError('Package integrity')
        if execute('source',[node,'scripts/ea312-package-integrity.mjs','verify'],ROOT/'app')!='PASS':raise RuntimeError('Source integrity')
        with tempfile.TemporaryDirectory(prefix='Tavora RC15 isolated ') as d:
            copy=Path(d);manifest=json.loads((ROOT/'RC15_PACKAGE_MANIFEST.json').read_text(encoding='utf8'))
            for rel,info in manifest['files'].items():
                src=ROOT/rel;dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
                if sha(dst)!=info['sha256']:raise RuntimeError('Copy integrity')
            shutil.copy2(ROOT/'RC15_PACKAGE_MANIFEST.json',copy/'RC15_PACKAGE_MANIFEST.json')
            if execute('copy',[node,'qa/verify_rc15.mjs'],copy)!='PASS':raise RuntimeError('Copy integrity')
            for group,rel in plan:
                if execute(group,[node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',rel],copy,'tap')=='INTERRUPTED':raise KeyboardInterrupt
            if browser==2 and execute('browser-rc12',[sys.executable,'-B','-u',str(copy/'qa/rc12-browser.py'),str(copy/'app'),str(out/'browser-rc12')],copy,'browser')=='INTERRUPTED':raise KeyboardInterrupt
            if browser and execute('browser',[sys.executable,'-B','-u',str(copy/'qa/rc15-browser.py'),str(copy/'app'),str(out/'browser')],copy,'browser')=='INTERRUPTED':raise KeyboardInterrupt
        state='PASS' if len(rows)==3+len(plan)+int(browser) and all(x['status']=='PASS' for x in rows) else 'NON_PASS'
    except KeyboardInterrupt:state='INTERRUPTED'
    except (OSError,RuntimeError,ValueError,AssertionError,subprocess.SubprocessError) as e:print('Gate blocked: '+type(e).__name__+' '+str(e),flush=True)
    finally:save(state);print('FINAL '+state+' | mode '+args.mode+' | commercial release HOLD | '+str(out),flush=True)
    return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
