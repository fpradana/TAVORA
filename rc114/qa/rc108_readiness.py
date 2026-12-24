"""Preflight and portable automated QA evidence. No application data or UAT export."""
import argparse, hashlib, http.server, json, os, platform, re, shutil, subprocess, sys, tempfile, threading, uuid, zipfile
from pathlib import Path
from rc102_closeout import ROOT, BASE, SOURCE, HIST, require, safe_file, verify_manifest, audit_run, plan, readj, sha, AuditError
ANCHOR='4ba545733652b164acfed16b248d651cb00ff320097c4bcbf7d1b5731977fa4a'
LIMIT=128*1024*1024

def package(root):
    old=verify_manifest(root,'RC102_PACKAGE_MANIFEST.json',ANCHOR)
    m=verify_manifest(root,'RC108_PACKAGE_MANIFEST.json')
    require(m['release']=='TAVORA BETA 0.1 RC108' and all(m['files'].get(k)==v for k,v in old['files'].items()),'RC102 baseline changed')
    return m

def probe(engine, browser):
    token=uuid.uuid4().hex
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200);self.send_header('Content-Type','text/plain');self.end_headers();self.wfile.write(token.encode())
        def log_message(self,*args):pass
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();b=None
        try:
            kwargs={'headless':True,'timeout':12000}
            if engine=='chromium':
                kwargs['args']=['--no-proxy-server']
                if os.getenv('CHROMIUM_PATH'):kwargs['executable_path']=os.environ['CHROMIUM_PATH']
                elif os.name=='nt':kwargs['channel']='msedge'
                elif Path('/usr/bin/chromium').exists():kwargs.update(executable_path='/usr/bin/chromium',args=['--no-proxy-server','--no-sandbox','--disable-dev-shm-usage'])
            try:b=browser.launch(**kwargs)
            except Exception:
                if engine!='chromium':raise
                b=browser.launch(headless=True,timeout=12000,args=['--no-proxy-server'])
            page=b.new_page();r=page.goto(f'http://127.0.0.1:{server.server_port}/',timeout=8000)
            require(r is not None and r.status==200 and page.locator('body').inner_text()==token,'loopback response mismatch')
            return {'status':'PASS'}
        except Exception as e:
            # No stack, filesystem paths, or URL from underlying exceptions in report.
            err=str(e);codes=re.findall(r'ERR_[A-Z_]+',err)
            return {'status':'BLOCKED','reason':codes[0] if codes else type(e).__name__}
        finally:
            try:
                if b:b.close()
            finally:server.shutdown();thread.join(timeout=2)

def preflight(root, browsers=False):
    m=package(root);checks={'package':{'status':'PASS','files':len(m['files'])}}
    try:
        node=shutil.which('node');require(node,'Node not found')
        v=subprocess.check_output([node,'-v'],text=True,timeout=10).strip();require(bool(re.fullmatch(r'v(?:26\.\d+\.\d+|22\.(?:1[3-9]|[2-9]\d|\d{3,})\.\d+)',v)),'unsupported Node')
        subprocess.run([node,'--no-warnings','-e',"const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(':memory:');if(d.prepare('SELECT 1 AS ok').get().ok!==1)process.exit(1);d.close()"],check=True,timeout=15,capture_output=True)
        checks['node_sqlite']={'status':'PASS','version':v}
    except Exception as e:checks['node_sqlite']={'status':'BLOCKED','reason':str(e) if isinstance(e,AuditError) else type(e).__name__}
    for name,path in [('package_disk',root),('temp_disk',Path(tempfile.gettempdir()))]:
        # Conservative advisory budget for isolated copy, profiles, and logs; not an exact requirement.
        free=shutil.disk_usage(path).free;budget=max(1024**3,3*sum(x['bytes'] for x in m['files'].values()));checks[name]={'status':'PASS' if free>=budget else 'BLOCKED','free_bytes':free,'advisory_minimum_bytes':budget}
    try:
        from PIL import Image
        Image.new('RGB',(1,1)).tobytes();checks['pillow']={'status':'PASS'}
    except Exception as e:checks['pillow']={'status':'BLOCKED','reason':type(e).__name__}
    if browsers:
        try:
            from playwright.sync_api import sync_playwright
            with sync_playwright() as pw:
                for engine in ('chromium','firefox','webkit'):checks[engine]=probe(engine,getattr(pw,engine))
        except Exception as e:checks['playwright']={'status':'BLOCKED','reason':type(e).__name__}
    else:checks['browser_probe']={'status':'NOT_RUN'}
    return {'release':'RC108','platform':platform.system(),'checks':checks,'status':'BLOCKED' if any(c['status']=='BLOCKED' for c in checks.values()) else 'PREFLIGHT_PASS' if browsers else 'BROWSER_NOT_RUN','windows_acceptance':False,'release_authorized':False}

def collect(root,run):
    s=readj(safe_file(run,'summary.json')); require(s['release']=='RC96' and s['package_manifest_sha256']==BASE and s['source_manifest_sha256']==SOURCE,'not current RC96 evidence');require(s['state'] in ('PASS','NON_PASS','BLOCKED','INTERRUPTED'),'invalid run state')
    require(s['mode'] in ('full','extended','package'),'invalid mode')
    allowed={'PACKAGE','COPY','SOURCE','EXTENDED','HOST','REPORT-VALIDATOR','FULL','SOURCE-AFTER'}|{'BROWSER-'+x for x in plan(root)}
    files={'summary.json':safe_file(run,'summary.json')};seen=set()
    for row in s['results']:
        g=row['group'];require(g not in seen,'duplicate group');seen.add(g)
        if g=='RUNNER':require(row['status']=='BLOCKED' and 'log' not in row,'invalid runner record');continue
        require(g in allowed,'unexpected group: '+g)
        name=g+('.tap' if g in ('EXTENDED','HOST','FULL') else '.log');require(row['log']==name,'unexpected log path');p=safe_file(run,name);require(sha(p)==row['sha256'],'log hash mismatch');files[name]=p
        if g.startswith('BROWSER-') and 'browser_report_sha256' in row:
            name='browser/'+g[8:]+'/summary.json';p=safe_file(run,name);require(sha(p)==row['browser_report_sha256'],'browser report hash mismatch');files[name]=p
    classification='DIAGNOSTIC_ONLY'
    if s['state']=='PASS' and s['mode']=='full':audit_run(root,run);classification='FULL_RUN_ARTIFACTS_CONSISTENT'
    require(sum(p.stat().st_size for p in files.values())<=LIMIT,'evidence too large')
    return files,classification

def export(root,run,dest):
    require(not dest.exists(),'destination already exists');require(root.resolve() not in dest.resolve().parents,'destination must be outside package')
    files,classification=collect(root,run);manifest={'format':1,'kind':'RC108_AUTOMATED_QA_EVIDENCE','classification':classification,'files':{k:{'bytes':p.stat().st_size,'sha256':sha(p)} for k,p in files.items()}}
    # Build in a temporary file, then exclusive create; never overwrite operator files.
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        zpath=Path(tmp)/'evidence.zip'
        with zipfile.ZipFile(zpath,'w',zipfile.ZIP_DEFLATED) as z:
            for k,p in files.items():z.write(p,k)
            z.writestr('EVIDENCE_MANIFEST.json',json.dumps(manifest,indent=2)+'\n')
        verify_bundle(root,zpath)
        with zpath.open('rb') as src,dest.open('xb') as out:shutil.copyfileobj(src,out)
    return {'classification':classification,'files':len(files),'sha256':sha(dest),'release_authorized':False}

def verify_bundle(root,path):
    with zipfile.ZipFile(path) as z, tempfile.TemporaryDirectory() as tmp:
        names=z.namelist();require(len(names)==len(set(names)) and len(names)<=100,'duplicate or excessive ZIP entries');require(sum(i.file_size for i in z.infolist())<=LIMIT+1024*1024,'evidence archive too large')
        m=json.loads(z.read('EVIDENCE_MANIFEST.json'));require(m['format']==1 and m['kind']=='RC108_AUTOMATED_QA_EVIDENCE','invalid evidence manifest');require(set(names)==set(m['files'])|{'EVIDENCE_MANIFEST.json'},'unexpected archive members')
        allowed={'summary.json'}|{g+('.tap' if g in ('EXTENDED','HOST','FULL') else '.log') for g in ('PACKAGE','COPY','SOURCE','EXTENDED','HOST','REPORT-VALIDATOR','FULL','SOURCE-AFTER')}|{'BROWSER-'+g+'.log' for g in plan(root)}|{'browser/'+g+'/summary.json' for g in plan(root)}
        d=Path(tmp)
        for name,info in m['files'].items():
            require(name in allowed,'unexpected evidence file: '+name);b=z.read(name);require(len(b)==info['bytes'] and hashlib.sha256(b).hexdigest()==info['sha256'],'archive content mismatch');p=d/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
        files,classification=collect(root,d);require(set(files)==set(m['files']) and classification==m['classification'],'archive classification mismatch')
        return {'classification':classification,'files':len(files),'release_authorized':False}

def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='action',required=True);a=sub.add_parser('preflight');a.add_argument('--browser',action='store_true');a=sub.add_parser('export-run');a.add_argument('run',type=Path);a.add_argument('destination',type=Path);a.add_argument('--confirm-synthetic',action='store_true',required=True);a=sub.add_parser('verify-bundle');a.add_argument('archive',type=Path);args=p.parse_args()
    try:
        if args.action=='preflight':out=preflight(ROOT,args.browser)
        else:
            package(ROOT)
            out=export(ROOT,args.run,args.destination) if args.action=='export-run' else verify_bundle(ROOT,args.archive)
        print(json.dumps(out,indent=2));return 2 if out.get('status') in ('BLOCKED','BROWSER_NOT_RUN') else 0
    except (OSError,ValueError,KeyError,TypeError,zipfile.BadZipFile) as e:print(json.dumps({'status':'INVALID','error':str(e),'release_authorized':False}));return 1
if __name__=='__main__':sys.exit(main())
