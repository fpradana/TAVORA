"""RC24: verify inherited evidence, review remaining criteria, execute isolated rechecks.
No acceptance is granted automatically. Never runs against a user's database."""
import argparse,csv,json,os,platform,re,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from regression_v4 import run_logged,counters,valid,sha,atomic_json
from run_rc18 import verify_package as verify_rc18,verify_evidence as evidence_rc18,require,readjson
ROOT=Path(__file__).resolve().parent.parent
ANCHOR='44d23605c57efec4cac8ad27369e15226560eba5594eaa4bb6b707d20d543c6f'
GROUPS='tables table-move shift-controls inventory inventory-completion finance finance-completion owner-web catalog growth saas shared-authority payment hardware offline-inventory ea35-customer-lan financial-hardening rc24-boundaries'.split()
def rows(p):
    with p.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def verify_package(root):
    old=root/'RC18_PACKAGE_MANIFEST.json';require(sha(old)==ANCHOR,'RC18 anchor mismatch');m=readjson(root/'RC24_PACKAGE_MANIFEST.json');prev=readjson(old)['files'];files=m['files'];require(m['format']==1 and m['release']=='TAVORA BETA 0.1 RC24','Invalid manifest')
    require(all(files.get(k)==v for k,v in prev.items()),'RC18 files changed');require(files.get(old.name,{}).get('sha256')==ANCHOR,'RC18 manifest not indexed');seen=set()
    for rel,v in files.items():
        parts=rel.split('/');require(all(x and x not in ('.','..') and not re.search(r'[\\:<>|?*"\x00-\x1f]|[. ]$',x) for x in parts),'Unsafe path');require(rel.casefold() not in seen,'Case collision');seen.add(rel.casefold());p=root
        for part in parts:
            p=p/part;require(not p.is_symlink() and not (hasattr(p,'is_junction') and p.is_junction()),'Linked path: '+rel)
        require(p.is_file() and p.stat().st_size==v['bytes'] and sha(p)==v['sha256'],'Mismatch: '+rel)
    return len(files)
def verify_review(root):
    inherited=evidence_rc18(root);folder=root/'release/rc24';prior=rows(root/'release/rc18/formal_review_186.csv');remaining={r['case_id']:r for r in prior if not r['exact_prior_tap_matches'] and not r['rc18_related_recheck']};review=rows(folder/'remaining_39_review.csv');s=readjson(folder/'local_validation.json');require(len(remaining)==len(review)==39 and {r['case_id'] for r in review}==set(remaining),'Missing or duplicate original criteria');require(s['source_manifest_sha256']==sha(root/'app/EA312_FILE_MANIFEST.json'),'Source mismatch');require(set(s['groups'])==set(GROUPS),'Unexpected group set');titles={};total=0
    for g,entry in s['groups'].items():
        require(entry['log']==g+'.tap','Unsafe evidence name');p=folder/'evidence'/entry['log'];require(sha(p)==entry['sha256'],'Log hash mismatch: '+g);raw=p.read_text(encoding='utf8');c=counters(raw);require(valid(c) and all(entry[k]==v for k,v in c.items()),'Invalid TAP counters: '+g);names=re.findall(r'^ok \d+ - (.+)$',raw,re.M);require(names==entry['titles'] and len(names)==c['tests'],'Title mismatch: '+g);titles[g]=set(names);total+=c['pass']
    require(total==s['individual_pass'],'Test count mismatch');mapped=0;dispositions={}
    for r in review:
        require(all(r.get(k)==v for k,v in remaining[r['case_id']].items()),'Criteria changed: '+r['case_id']);require(r['formal_acceptance']=='NOT_RUN','Unapproved acceptance');g=r['rc24_group'];names=json.loads(r['rc24_titles']);d=r['rc24_disposition'];dispositions[d]=dispositions.get(d,0)+1
        if g:
            require(d=='OPEN_RELATED_RECHECK' and g in titles and isinstance(names,list) and len(names)>0 and all(n in titles[g] for n in names),'Invalid reference: '+r['case_id']);require(r['rc24_sha256']==s['groups'][g]['sha256'],'Reference hash mismatch');mapped+=1
        else:require(not names and not r['rc24_sha256'] and d in ('OPEN_IMPLEMENTATION_GAP','OPEN_NO_NEW_EVIDENCE'),'Invalid unmapped row')
        require(bool(r['rc24_limit']),'Missing limitation')
    require(mapped==s['new_related_rows'] and dispositions==s['disposition_counts'],'Review counts mismatch');return {'inherited':inherited,'reviewed':39,'related_new':mapped,'dispositions':dispositions,'evidence_logs':len(titles),'individual_pass':total}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--mode',choices=['package','targeted','full'],default='targeted');args=ap.parse_args();out=ROOT/'RC24_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);results=[];state='BLOCKED';runtime='NOT_RUN';node=shutil.which('node');env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None)
    def save():atomic_json(out/'summary.json',{'release':'RC24','mode':args.mode,'state':state,'runtime':runtime,'platform':platform.platform(),'results':results,'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','release_gate':'HOLD','package_manifest_sha256':sha(ROOT/'RC24_PACKAGE_MANIFEST.json')})
    def add(g,status,**details):results.append({'group':g,'status':status,**details});save();print(g,status,details,flush=True)
    try:
        save();add('PACKAGE','PASS',files=verify_package(ROOT));add('EVIDENCE','PASS',**verify_review(ROOT));require(node,'Node not found');runtime=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip();require(re.match(r'^v26\.',runtime) or (runtime.startswith('v22.') and int(runtime.split('.')[1])>=13),'Unsupported Node')
        if args.mode!='package':
            with tempfile.TemporaryDirectory(prefix='Tavora RC24 isolated ') as d:
                copy=Path(d);m=readjson(ROOT/'RC24_PACKAGE_MANIFEST.json')
                for rel in m['files']:
                    dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/rel,dst)
                shutil.copy2(ROOT/'RC24_PACKAGE_MANIFEST.json',copy/'RC24_PACKAGE_MANIFEST.json');add('ISOLATED-COPY','PASS',files=verify_package(copy))
                for i,g in enumerate(GROUPS,1):
                    print(f'{i}/{len(GROUPS)} {g} START',flush=True);log=out/(g+'.tap');rel='qa/rc24-boundaries.test.mjs' if g=='rc24-boundaries' else 'app/tests/'+g+'.test.mjs';special,rc,sec=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',rel],copy,log,180,g,env=env);c=counters(log.read_text(encoding='utf8',errors='replace'));status=special or ('PASS' if rc==0 and valid(c) else 'FAIL');add(g,status,**c,exit=rc,seconds=sec,log=log.name,sha256=sha(log))
                    if status=='INTERRUPTED':raise KeyboardInterrupt
        if args.mode=='full':
            log=out/'rc18-integrated.log';special,rc,sec=run_logged([sys.executable,'-B','-u',str(ROOT/'qa/run_rc18.py'),'--mode','full'],ROOT,log,7200,'RC18 integrated',env=env);status=special or ('PASS' if rc==0 else 'NON_PASS');add('RC18-INTEGRATED',status,exit=rc,seconds=sec,log=log.name,sha256=sha(log));
            if status=='INTERRUPTED':raise KeyboardInterrupt
        state='PASS' if all(r['status']=='PASS' for r in results) else 'NON_PASS'
    except KeyboardInterrupt:state='INTERRUPTED'
    except (OSError,ValueError,RuntimeError,KeyError,TypeError,subprocess.SubprocessError) as e:add('GATE','BLOCKED',reason=str(e));state='BLOCKED'
    finally:save();print('FINAL',state,'| acceptance HOLD |',out,flush=True)
    return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
