"""RC18 formal evidence review and isolated recheck. No acceptance is granted by this runner."""
import argparse,csv,hashlib,json,os,platform,re,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from regression_v4 import run_logged,counters,valid,sha,atomic_json
ROOT=Path(__file__).resolve().parent.parent
ANCHOR='a32a203e71bfdebe328b7f4285291d5d2810df9ed18b77818a4969f613ef08e5'
GROUPS='auth admin-controls shared-authority payment shift-controls kitchen kitchen-completion inventory inventory-completion finance finance-completion growth saas promotion offline-inventory hardware'.split()
def require(condition,message):
    if not condition:raise RuntimeError(message)
def readjson(p):return json.loads(p.read_text(encoding='utf8'))
def verify_package(root):
    m=readjson(root/'RC18_PACKAGE_MANIFEST.json'); old=root/'RC15_PACKAGE_MANIFEST.json'
    require(m['release']=='TAVORA BETA 0.1 RC18' and m['format']==1,'Invalid manifest')
    require(sha(old)==ANCHOR,'RC15 manifest changed')
    oldfiles=readjson(old)['files']; files=m['files']; require(files.get(old.name,{}).get('sha256')==ANCHOR,'RC15 manifest missing')
    require(all(files.get(k)==v for k,v in oldfiles.items()),'RC15 listed files changed')
    seen=set()
    for rel,v in files.items():
        parts=rel.split('/');require(all(x and x not in ('.','..') and not re.search(r'[\\:<>|?*"\x00-\x1f]|[. ]$',x) for x in parts),'Unsafe path')
        require(rel.casefold() not in seen,'Case collision');seen.add(rel.casefold()); p=root
        for part in parts:
            p=p/part;require(not p.is_symlink() and not (hasattr(p,'is_junction') and p.is_junction()),'Linked path: '+rel)
        require(p.is_file() and p.stat().st_size==v['bytes'] and sha(p)==v['sha256'],'Mismatch: '+rel)
    return len(files)
def verify_evidence(root):
    folder=root/'release/rc18'; prior=list(csv.DictReader((root/'release/formal_acceptance_186.csv').open(encoding='utf-8-sig')));rows=list(csv.DictReader((folder/'formal_review_186.csv').open(encoding='utf-8-sig')));summary=readjson(folder/'local_validation.json')
    require(len(prior)==len(rows)==186 and len({r['case_id'] for r in rows})==186,'Formal matrix count or IDs')
    require(summary['source_manifest_sha256']==sha(root/'app/EA312_FILE_MANIFEST.json'),'Evidence source mismatch')
    require(set(summary['groups'])==set(GROUPS),'Evidence group set'); lookup={};total=0
    for group,entry in summary['groups'].items():
        require(entry['log']==group+'.tap','Unexpected evidence name');p=folder/'local-evidence'/entry['log'];require(sha(p)==entry['sha256'],'Evidence hash mismatch: '+group);raw=p.read_text(encoding='utf8');c=counters(raw);require(valid(c) and all(entry[k]==v for k,v in c.items()),'Non-pass evidence: '+group);titles=re.findall(r'^ok \d+ - (.+)$',raw,re.M);require(titles==entry['titles'] and len(titles)==c['tests'],'Evidence title count mismatch');lookup[group]=set(titles);total+=c['pass']
    require(total==summary['individual_pass'],'Evidence totals mismatch')
    mapped=0
    for a,b in zip(prior,rows):
        require(all(b.get(k)==v for k,v in a.items()),'Original criteria changed: '+a['case_id']);require(b['formal_acceptance']=='NOT_RUN','Unapproved acceptance')
        ref=b['rc18_related_recheck']
        if not ref:continue
        m=re.match(r'tests/([\w-]+)\.test\.mjs :: ',ref);require(m is not None,'Invalid reference');group=m.group(1);require(group in lookup,'Unknown group');prefix=m.group();rest=ref
        while rest:
            require(rest.startswith(prefix),'Invalid evidence prefix');rest=rest[len(prefix):];options=[t for t in lookup[group] if rest==t or rest.startswith(t+'; '+prefix)];require(bool(options),'Unknown TAP title');t=max(options,key=len);rest=rest[len(t):];rest=rest[2:] if rest else ''
        require(b['rc18_evidence_sha256']==summary['groups'][group]['sha256'],'Mapped hash mismatch');mapped+=1
    require(mapped==summary['new_related_rows'],'Mapped count mismatch');return {'rows':len(rows),'mapped_new':mapped,'historical_test_pass':total,'evidence_logs':len(lookup)}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--mode',choices=['package','formal','full'],default='formal');args=ap.parse_args();out=ROOT/'RC18_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);rows=[];state='BLOCKED';node=shutil.which('node');env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None);runtime='NOT_RUN'
    def save():atomic_json(out/'summary.json',{'release':'RC18','mode':args.mode,'state':state,'runtime':runtime,'platform':platform.platform(),'results':rows,'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','release_gate':'HOLD','package_manifest_sha256':sha(ROOT/'RC18_PACKAGE_MANIFEST.json')})
    def add(name,status,**details):rows.append({'group':name,'status':status,**details});save();print(name,status,details,flush=True)
    try:
        save();add('PACKAGE','PASS',files=verify_package(ROOT));add('FORMAL-EVIDENCE','PASS',**verify_evidence(ROOT));require(node,'Node not found');runtime=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip();require(re.match(r'^v26\.',runtime) or (runtime.startswith('v22.') and int(runtime.split('.')[1])>=13),'Unsupported Node')
        if args.mode!='package':
            with tempfile.TemporaryDirectory(prefix='Tavora RC18 isolated ') as d:
                copy=Path(d);m=readjson(ROOT/'RC18_PACKAGE_MANIFEST.json');
                for rel in m['files']:
                    dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/rel,dst)
                shutil.copy2(ROOT/'RC18_PACKAGE_MANIFEST.json',copy/'RC18_PACKAGE_MANIFEST.json');add('ISOLATED-COPY','PASS',files=verify_package(copy))
                for i,g in enumerate(GROUPS,1):
                    print(f'{i}/{len(GROUPS)} {g} START',flush=True);log=out/(g+'.tap');special,rc,sec=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','tests/'+g+'.test.mjs'],copy/'app',log,180,g,env=env);c=counters(log.read_text(encoding='utf8',errors='replace'));status=special or ('PASS' if rc==0 and valid(c) else 'FAIL');add(g,status,**c,exit=rc,seconds=sec,log=log.name,sha256=sha(log));
                    if status=='INTERRUPTED':raise KeyboardInterrupt
        if args.mode=='full':
            log=out/'rc15-integrated.log';special,rc,sec=run_logged([sys.executable,'-B','-u',str(ROOT/'qa/run_rc15.py'),'--mode','full'],ROOT,log,7200,'RC15 integrated',env=env);add('RC15-INTEGRATED',special or ('PASS' if rc==0 else 'NON_PASS'),exit=rc,seconds=sec,log=log.name,sha256=sha(log));
        state='PASS' if rows and all(r['status']=='PASS' for r in rows) else 'NON_PASS'
    except KeyboardInterrupt:state='INTERRUPTED'
    except (OSError,ValueError,RuntimeError,KeyError,TypeError,subprocess.SubprocessError) as e:add('GATE','BLOCKED',reason=str(e))
    finally:save();print('FINAL',state,'| acceptance HOLD |',out,flush=True)
    return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
