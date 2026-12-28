"""Read-only closeout audit. Validates local artifacts, not tester identity or signatures."""
import argparse,csv,datetime,json,re,sys
from pathlib import Path
from regression_v4 import sha,counters,valid
from rc96_report import validate_browser_report
from run_rc96 import FULL_EXPECTED
ROOT=Path(__file__).resolve().parent.parent
BASE='286011c275cb10b164a32b9dcf4cb85ce35e4c03c144ee4dd1b27dcefbb9ce8b'
SOURCE='56942eca293ce54d4780c50cfcad75cb908c2c1b7a58a9965eef993552117f0d'
HIST='77aefab4313ffd0efb26d4d70e50d944f75056b45292a0ee4ce0de6f58bf9913'
HIST_SOURCE='f8e9833f97cce16b25e18443fa12c4366dd109593a058bdf211949095f85721d'
HIST_TAP={'EXTENDED':57,'HOST':3,'FULL':1234}
TAP={**HIST_TAP,'FULL':FULL_EXPECTED}
FIELDS=['id','role','scenario','expected','local_web_scope','status','actual','severity','browser_os','tester','date','evidence_file','evidence_sha256']
class AuditError(ValueError): pass

def require(ok,message):
    if not ok: raise AuditError(message)
def readj(p): return json.loads(p.read_text(encoding='utf-8'))
def safe_file(base,rel):
    require(isinstance(rel,str) and bool(rel),'missing relative path')
    parts=rel.split('/')
    require(all(x not in ('','.','..') and not re.search(r'[\\:<>|?*"\x00-\x1f]',x) and not x.endswith(('.', ' ')) for x in parts),'unsafe evidence path: '+rel)
    p=base
    for part in parts:
        p=p/part
        require(not p.is_symlink() and not getattr(p,'is_junction',lambda:False)(),'linked evidence path: '+rel)
    require(p.is_file(),'missing file: '+rel)
    return p

def verify_manifest(root,name,expected=None):
    path=safe_file(root,name)
    if expected: require(sha(path)==expected,'manifest hash mismatch: '+name)
    m=readj(path);require(m['format']==1 and isinstance(m['files'],dict),'invalid manifest')
    seen=set()
    for rel,info in m['files'].items():
        require(rel.casefold() not in seen,'case collision: '+rel);seen.add(rel.casefold())
        p=safe_file(root,rel);require(p.stat().st_size==info['bytes'] and sha(p)==info['sha256'],'file mismatch: '+rel)
    return m

def plan(root): return readj(root/'qa/rc96-browser-plan.json')
def audit_run(root,run,history=False):
    s=readj(safe_file(run,'summary.json')); bplan=plan(root)
    require(s['release']=='RC96' and s['mode']=='full','not a full RC96 run')
    require(s['package_manifest_sha256']==(HIST if history else BASE),'run package hash mismatch')
    require(s['source_manifest_sha256']==(HIST_SOURCE if history else SOURCE),'run source hash mismatch')
    require(s['state']=='PASS','run not PASS')
    require(type(s['browser_requested']) is bool,'invalid browser flag')
    expected=['PACKAGE','COPY','SOURCE','EXTENDED','HOST','REPORT-VALIDATOR','FULL']
    if s['browser_requested']: expected += ['BROWSER-'+k for k in bplan]
    expected+=['SOURCE-AFTER']
    rows=s['results'];require(isinstance(rows,list) and [r['group'] for r in rows]==expected,'missing, duplicate, extra or misordered result groups')
    manifest=readj(root/('release/rc96/evidence/tested-manifest.json' if history else 'RC96_PACKAGE_MANIFEST.json'))
    count=len(manifest['files']);browser_count=0
    tap=HIST_TAP if history else TAP
    source_count=2840 if history else len(readj(root/'app/EA312_FILE_MANIFEST.json')['files'])
    total=sum(tap.values())
    for r in rows:
        g=r['group'];require(r['status']=='PASS' and type(r['exit']) is int and r['exit']==0,'non-pass group: '+g)
        name=g+('.tap' if g in tap else '.log');require(r['log']==name,'unexpected log name: '+g)
        p=safe_file(run,name);require(sha(p)==r['sha256'],'log hash mismatch: '+g);raw=p.read_text(encoding='utf-8')
        if g in tap:
            c=counters(raw);require(valid(c) and c['tests']==tap[g] and all(type(r.get(k)) is int and r[k]==v for k,v in c.items()),'TAP counters mismatch: '+g)
            require(all(len(re.findall(r'^# '+k+r' \d+\s*$',raw,re.M))==1 for k in c),'ambiguous TAP totals: '+g)
            require(raw.startswith('TAP version 13'),'not TAP: '+g)
        elif g in ('PACKAGE','COPY'):
            require(raw.strip()==f'RC96 PACKAGE MATCH: {count} listed files; new source baseline. Byte integrity, not signature.','package log mismatch: '+g)
        elif g in ('SOURCE','SOURCE-AFTER'):
            j=json.loads(raw);require(j=={'status':'MATCH','files':source_count,'missing':[],'changed':[],'extra':[]},'source log mismatch: '+g)
        elif g=='REPORT-VALIDATOR':
            require(re.search(r'^Ran 7 tests in [\d.]+s\s*$',raw,re.M) and raw.rstrip().endswith('\nOK'),'report validator log mismatch')
        elif g.startswith('BROWSER-'):
            label=g[8:]; report=safe_file(run,'browser/'+label+'/summary.json');require(sha(report)==r['browser_report_sha256'],'browser report hash mismatch: '+label)
            br=readj(report)['results'];cv=validate_browser_report(br,bplan[label]['ids']);require(cv['all_pass'] and cv==r['browser_coverage'],'browser coverage mismatch: '+label)
            require(r['browser_counts']=={'PASS':len(br),'FAIL':0,'BLOCKED':0},'browser count mismatch: '+label);browser_count+=len(br)
    require(s['individual_tests_pass']==total,'aggregate test count mismatch')
    require(s['formal_acceptance']=='NOT_RUN' and s['independent_uat']=='NOT_RUN' and s['commercial_gate']=='HOLD','unexpected release claim')
    windows=s['platform'].startswith('Windows-') and bool(re.fullmatch(r'v26\.\d+\.\d+',s['node']))
    return {'artifact_consistent':True,'historical':history,'tests':total,'browser_entries':browser_count,'windows_node26_reported':windows,'local_browser_complete':s['browser_requested'],'summary_sha256':sha(run/'summary.json')}

def pilot_rows(root):
    with (root/'release/pilot_acceptance_66.csv').open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    require(len(rows)==66 and len({r['id'] for r in rows})==66 and sum(r['local_web_scope']=='REQUIRED' for r in rows)==60,'pilot plan mismatch')
    return rows

def uat_binding(root):
    return {'format':1,'source_manifest_sha256':SOURCE,'rc96_package_manifest_sha256':BASE,'pilot_plan_sha256':sha(root/'release/pilot_acceptance_66.csv'),'scope':'LOCAL_SYNTHETIC_ONLY'}

def init_uat(root,dest):
    require(not dest.exists(),'UAT destination already exists')
    dest=dest.resolve();require(root.resolve() not in dest.parents and dest!=root.resolve(),'UAT must be outside package')
    dest.mkdir(parents=True);(dest/'evidence').mkdir()
    (dest/'binding.json').write_text(json.dumps(uat_binding(root),indent=2)+'\n',encoding='utf-8')
    with (dest/'pilot.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader()
        for r in pilot_rows(root): w.writerow({**{k:r[k] for k in FIELDS[:5]},'status':'NOT_RUN'})

def audit_uat(root,dest):
    require(readj(safe_file(dest,'binding.json'))==uat_binding(root),'UAT binding mismatch')
    with safe_file(dest,'pilot.csv').open(encoding='utf-8-sig',newline='') as f:
        rd=csv.DictReader(f);require(rd.fieldnames==FIELDS,'UAT header mismatch');rows=list(rd)
    expected=pilot_rows(root);require(len(rows)==66 and [r['id'] for r in rows]==[r['id'] for r in expected],'UAT missing, duplicate or reordered cases')
    counts={k:0 for k in ['PASS','FAIL','BLOCKED','NOT_RUN']};required=counts.copy()
    for r,e in zip(rows,expected):
        require(None not in r and all(isinstance(v,str) for v in r.values()),'malformed UAT row')
        require(all(r[k]==e[k] for k in FIELDS[:5]),'UAT scenario changed: '+e['id'])
        status=r['status'];require(status in counts,'invalid UAT status: '+e['id']);counts[status]+=1
        if e['local_web_scope']=='REQUIRED':required[status]+=1
        if status!='NOT_RUN':
            require(all(r[k].strip() for k in ('actual','severity','browser_os','tester','date','evidence_file','evidence_sha256')),'missing UAT evidence metadata: '+e['id'])
            require(bool(re.fullmatch(r'\d{4}-\d{2}-\d{2}',r['date'])),'invalid date: '+e['id']);datetime.date.fromisoformat(r['date'])
            require(r['evidence_file'].startswith('evidence/'),'evidence must be in evidence/: '+e['id']);p=safe_file(dest,r['evidence_file']);require(p.stat().st_size>0 and sha(p)==r['evidence_sha256'],'UAT evidence mismatch: '+e['id'])
        else: require(all(not r[k].strip() for k in FIELDS[6:]),'NOT_RUN row has execution metadata: '+e['id'])
    return {'counts':counts,'required_counts':required,'all_required_reported_pass':required['PASS']==60 and counts['FAIL']==0 and counts['BLOCKED']==0,'artifact_consistent':True,'identity_verified':False}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--run',type=Path);p.add_argument('--uat',type=Path);p.add_argument('--init-uat',type=Path);a=p.parse_args()
    out={'release':'RC102','commercial_gate':'HOLD','formal_acceptance':'NOT_RUN','release_authorized':False}
    try:
        base=verify_manifest(ROOT,'RC96_PACKAGE_MANIFEST.json',BASE);m=verify_manifest(ROOT,'RC102_PACKAGE_MANIFEST.json');require(m['release']=='TAVORA BETA 0.1 RC102' and all(m['files'].get(k)==v for k,v in base['files'].items()),'RC96 baseline changed')
        hp=safe_file(ROOT,'release/rc96/evidence/tested-manifest.json');require(sha(hp)==HIST,'manifest hash mismatch: release/rc96/evidence/tested-manifest.json');hist=readj(hp);require(hist['format']==1 and set(hist['files']).issubset(base['files']),'historical baseline missing paths')
        out['package_files']=len(m['files']);out['historical']=audit_run(ROOT,ROOT/'release/rc96/evidence/validated-run',True)
        if a.init_uat: init_uat(ROOT,a.init_uat)
        out['current_run']=audit_run(ROOT,a.run) if a.run else None
        out['uat']=audit_uat(ROOT,a.uat) if a.uat else None
        run=out['current_run'] or {};uat=out['uat'] or {};out['local_evidence_ready_for_human_review']=bool(run.get('windows_node26_reported') and run.get('local_browser_complete') and uat.get('all_required_reported_pass'))
        out['status']='REVIEW_REQUIRED' if out['local_evidence_ready_for_human_review'] else 'PENDING_EXTERNAL_QA';print(json.dumps(out,indent=2));return 0 if out['local_evidence_ready_for_human_review'] else 2
    except (AuditError,OSError,ValueError,KeyError,TypeError) as e:
        out['status']='INVALID_EVIDENCE';out['error']=str(e);print(json.dumps(out,indent=2));return 1
if __name__=='__main__':sys.exit(main())
