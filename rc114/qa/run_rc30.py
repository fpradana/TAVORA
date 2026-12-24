"""RC30 isolated verification. Diagnostic reproduction is not acceptance PASS."""
import argparse,json,os,platform,re,shutil,subprocess,sys,tempfile,time,uuid
from pathlib import Path
from regression_v4 import run_logged,counters,valid,sha,atomic_json
from run_rc24 import verify_package as verify_rc24,verify_review as review_rc24,rows,require,readjson
ROOT=Path(__file__).resolve().parent.parent
ANCHOR='cb21ac0bf7c85c0805c8c7593d49c3c1ea221b1c52b300c5477dcff5252548fb'
def verify_package(root):
    old=root/'RC24_PACKAGE_MANIFEST.json';require(sha(old)==ANCHOR,'RC24 anchor mismatch');m=readjson(root/'RC30_PACKAGE_MANIFEST.json');prev=readjson(old)['files'];files=m['files'];require(m['format']==1 and m['release']=='TAVORA BETA 0.1 RC30','Invalid manifest');require(all(files.get(k)==v for k,v in prev.items()),'RC24 files changed');require(files.get(old.name,{}).get('sha256')==ANCHOR,'RC24 manifest not indexed');seen=set()
    for rel,v in files.items():
        parts=rel.split('/');require(all(x and x not in ('.','..') and not re.search(r'[\\:<>|?*"\x00-\x1f]|[. ]$',x) for x in parts),'Unsafe path');require(rel.casefold() not in seen,'Case collision');seen.add(rel.casefold());p=root
        for part in parts:
            p=p/part;require(not p.is_symlink() and not (hasattr(p,'is_junction') and p.is_junction()),'Linked path: '+rel)
        require(p.is_file() and p.stat().st_size==v['bytes'] and sha(p)==v['sha256'],'Mismatch: '+rel)
    return len(files)
def verify_review(root):
    inherited=review_rc24(root);folder=root/'release/rc30';prior={r['case_id']:r for r in rows(root/'release/rc24/remaining_39_review.csv') if r['rc24_disposition']!='OPEN_RELATED_RECHECK'};review=rows(folder/'remaining_11_review.csv');s=readjson(folder/'local_validation.json');require(len(prior)==len(review)==11 and {r['case_id'] for r in review}==set(prior),'Criteria mismatch');require(s['source_manifest_sha256']==sha(root/'app/EA312_FILE_MANIFEST.json'),'Source mismatch');p=folder/'evidence/rc30-exact-gaps.tap';require(s['log']==p.name and sha(p)==s['sha256'],'Evidence hash mismatch');raw=p.read_text(encoding='utf8');c=counters(raw);require(valid(c) and c['pass']==4,'Local evidence non-PASS');titles=re.findall(r'^ok \d+ - (.+)$',raw,re.M);require(titles==s['titles'] and len(titles)==4 and 'KNOWN GAP:' in raw,'Missing diagnostic evidence');counts={}
    for r in review:
        k=r['case_id'];require(all(r.get(a)==b for a,b in prior[k].items()),'Original criterion changed: '+k);require(r['formal_acceptance']=='NOT_RUN','Unapproved acceptance');d=r['rc30_review'];counts[d]=counts.get(d,0)+1;title=r['rc30_test_title'];expected=next((x for x in titles if x.startswith(k+' ')),'');require(title==expected and r['rc30_sha256']==(s['sha256'] if title else ''),'Invalid reference');require(bool(r['rc30_limit']),'Missing limitation');require(d==('OPEN_RELATED_SERVER_EVIDENCE' if k in ('QA-INV-003-02','QA-X-036') else 'OPEN_CONFIRMED_FINANCIAL_GAP' if k=='QA-X-022' else 'OPEN_FEATURE_SCOPE_DECISION'),'Incorrect disposition')
    require(counts=={'OPEN_RELATED_SERVER_EVIDENCE':2,'OPEN_CONFIRMED_FINANCIAL_GAP':1,'OPEN_FEATURE_SCOPE_DECISION':8},'Invalid scope counts');return {'inherited':inherited,'reviewed':11,'new_positive_related':2,'positive_related_total':177,'confirmed_financial_gap':1,'scope_decisions_open':8}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--mode',choices=['package','targeted','full'],default='targeted');args=ap.parse_args();out=ROOT/'RC30_VALIDATION_RESULTS'/f'{time.strftime("%Y%m%d-%H%M%S")}-{uuid.uuid4().hex[:8]}';out.mkdir(parents=True);results=[];state='BLOCKED';runtime='NOT_RUN';node=shutil.which('node');env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable);env.pop('NODE_OPTIONS',None)
    def save():atomic_json(out/'summary.json',{'release':'RC30','mode':args.mode,'state':state,'runtime':runtime,'platform':platform.platform(),'results':results,'independent_uat':'NOT_RUN','formal_acceptance':'NOT_RUN','commercial_gate':'HOLD','business_date_gate':'OPEN_CONFIRMED_GAP','package_manifest_sha256':sha(ROOT/'RC30_PACKAGE_MANIFEST.json')})
    def add(g,status,**details):results.append({'group':g,'status':status,**details});save();print(g,status,details,flush=True)
    try:
        save();add('PACKAGE','PASS',files=verify_package(ROOT));add('EVIDENCE','PASS',**verify_review(ROOT));require(node,'Node not found');runtime=subprocess.check_output([node,'-v'],text=True,timeout=20,env=env).strip();require(re.match(r'^v26\.',runtime) or (runtime.startswith('v22.') and int(runtime.split('.')[1])>=13),'Unsupported Node')
        if args.mode!='package':
            with tempfile.TemporaryDirectory(prefix='Tavora RC30 isolated ') as d:
                copy=Path(d);m=readjson(ROOT/'RC30_PACKAGE_MANIFEST.json')
                for rel in m['files']:
                    dst=copy/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/rel,dst)
                shutil.copy2(ROOT/'RC30_PACKAGE_MANIFEST.json',copy/'RC30_PACKAGE_MANIFEST.json');add('ISOLATED-COPY','PASS',files=verify_package(copy));log=out/'rc30-exact-gaps.tap';special,rc,sec=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1','qa/rc30-exact-gaps.test.mjs'],copy,log,180,'RC30 exact gaps',env=env);raw=log.read_text(encoding='utf8',errors='replace');c=counters(raw);success=rc==0 and valid(c) and c['tests']==4 and 'KNOWN GAP:' in raw;status=special or ('PASS' if success else 'FAIL');add('EXACT-GAPS',status,**c,functional_pass=3 if success else None,diagnostic_reproduced=1 if success else None,exit=rc,seconds=sec,log=log.name,sha256=sha(log))
                if status=='INTERRUPTED':raise KeyboardInterrupt
        if args.mode=='full':
            log=out/'rc24-integrated.log';special,rc,sec=run_logged([sys.executable,'-B','-u',str(ROOT/'qa/run_rc24.py'),'--mode','full'],ROOT,log,7200,'RC24 integrated',env=env);status=special or ('PASS' if rc==0 else 'NON_PASS');add('RC24-INTEGRATED',status,exit=rc,seconds=sec,log=log.name,sha256=sha(log));
            if status=='INTERRUPTED':raise KeyboardInterrupt
        state='PASS' if all(r['status']=='PASS' for r in results) else 'NON_PASS'
    except KeyboardInterrupt:state='INTERRUPTED'
    except (OSError,ValueError,RuntimeError,KeyError,TypeError,subprocess.SubprocessError) as e:add('GATE','BLOCKED',reason=str(e));state='BLOCKED'
    finally:save();print('FINAL',state,'| commercial HOLD | business cutoff OPEN |',out,flush=True)
    return 0 if state=='PASS' else 1
if __name__=='__main__':raise SystemExit(main())
