"""EA312 regression-only runner. Does not edit source or use live data."""
import argparse, csv, hashlib, json, os, platform, re, shutil, signal, subprocess, sys, tempfile, time
from pathlib import Path

VERSION = '4.0'
FIELDS = ['suite','file','status','tests','pass','fail','cancelled','skipped','todo','seconds','exit','log','log_sha256','reason']

def sha(path):
    with path.open('rb') as f:
        h=hashlib.sha256()
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()

def atomic_json(p,obj):
    tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(obj,indent=2,ensure_ascii=False),encoding='utf-8'); os.replace(tmp,p)

def counters(raw):
    result={}
    for k in ['tests','pass','fail','cancelled','skipped','todo']:
        matches=re.findall(r'^# '+k+r' (\d+)\s*$',raw,re.M)
        result[k]=int(matches[-1]) if matches else None
    return result

def valid(c):
    return c['tests'] is not None and c['tests']>0 and c['pass']==c['tests'] and all(c[k]==0 for k in ['fail','cancelled','skipped','todo'])

def stop_tree(p):
    if os.name=='nt':
        try: subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15,check=False)
        except (OSError,subprocess.TimeoutExpired): pass
        if p.poll() is None: p.kill()
    else:
        try: os.killpg(p.pid,signal.SIGKILL)
        except ProcessLookupError: pass
    try: p.wait(timeout=15)
    except subprocess.TimeoutExpired: p.kill(); p.wait(timeout=10)

def run_logged(argv,cwd,log,timeout,label,heartbeat=5,env=None):
    start=time.monotonic(); last=start; offset=0; remainder=b''; recent=''; status=None; p=None
    log.parent.mkdir(parents=True,exist_ok=True)
    with log.open('wb') as output:
        try:
            kw={'creationflags':subprocess.CREATE_NEW_PROCESS_GROUP} if os.name=='nt' else {'start_new_session':True}
            p=subprocess.Popen(argv,cwd=cwd,stdin=subprocess.DEVNULL,stdout=output,stderr=subprocess.STDOUT,env=env,**kw)
            while True:
                now=time.monotonic()
                with log.open('rb') as reader:
                    reader.seek(offset); data=reader.read(); offset=reader.tell()
                lines=(remainder+data).split(b'\n'); remainder=lines.pop()
                for line in lines:
                    s=line.decode('utf-8',errors='replace').strip()
                    if s.startswith('# Subtest:') or re.match(r'^(not )?ok \d+',s): recent=s[:180]
                if p.poll() is not None: break
                if now-start>=timeout:
                    status='TIMEOUT'; stop_tree(p); break
                if now-last>=heartbeat:
                    print(f'  {label} | {now-start:.0f}s / {timeout}s | {offset} bytes | {recent or "waiting for output"}',flush=True); last=now
                time.sleep(.2)
        except KeyboardInterrupt:
            status='INTERRUPTED'
            if p is not None: stop_tree(p)
        except OSError as e:
            status='BLOCKED'; output.write(f'Process error: {type(e).__name__}\n'.encode())
            if p is not None and p.poll() is None: stop_tree(p)
    return status, None if p is None else p.returncode,round(time.monotonic()-start,2)

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('source',type=Path); ap.add_argument('--resume',action='store_true'); ap.add_argument('--timeout',type=int,default=180); a=ap.parse_args()
    if a.timeout<15: ap.error('timeout must be >= 15 seconds')
    source=a.source.resolve(); kit=Path(__file__).resolve().parent
    if not (source/'EA312_FILE_MANIFEST.json').is_file(): source=source/'tavora_dev_0924'
    manifest_path=source/'EA312_FILE_MANIFEST.json'
    if not manifest_path.is_file(): sys.exit('EA312 manifest not found; select the patched source folder.')
    if kit==source or source in kit.parents or kit in source.parents: sys.exit('Keep the QA kit and source in separate folders.')
    node=shutil.which('node');
    if not node: sys.exit('Node not found on PATH.')
    node_version=subprocess.check_output([node,'-v'],text=True,timeout=20).strip()
    if not (re.match(r'^v26\.',node_version) or (re.match(r'^v22\.',node_version) and int(node_version.split('.')[1])>=13)): sys.exit('Use supported Node 22.13+ or Node 26.')
    env=dict(os.environ,TAVORA_IMAGE_PYTHON=sys.executable)
    # Avoid a user-supplied NODE_OPTIONS silently changing the test reporter or loader.
    env.pop('NODE_OPTIONS',None)
    probe=subprocess.run([sys.executable,'-c','import PIL; print(PIL.__version__)'],capture_output=True,text=True,timeout=20)
    pillow=probe.stdout.strip() if probe.returncode==0 else 'unavailable'
    manifest=json.loads(manifest_path.read_text(encoding='utf-8')); files=manifest['files']
    suites=json.loads((source/'scripts/beta-release-suites.json').read_text(encoding='utf-8'))
    assert set(suites)=={'critical','media','extended'},'Unexpected suite names'
    plan=[(s,f) for s in ['critical','media','extended'] for f in suites[s]]
    actual=sorted('tests/'+p.name for p in (source/'tests').glob('*.test.mjs'))
    if len(plan)!=len(set(f for _,f in plan)) or sorted(f for _,f in plan)!=actual or any(f not in files for _,f in plan): sys.exit('Suite manifest mismatch; no tests started.')
    key={'runner':VERSION,'runner_sha256':sha(Path(__file__)),'manifest_sha256':sha(manifest_path),'node':node_version,'node_binary':sha(Path(node)),'python':sys.version,'python_path':sys.executable,'pillow':pillow,'platform':platform.platform(),'source':str(source),'timeout':a.timeout}
    results_dir=kit/'QA_RESULTS_V4'; results_dir.mkdir(exist_ok=True)
    out=results_dir/f'{time.strftime("%Y%m%d-%H%M%S")}-{os.getpid()}'; out.mkdir()
    rows=[]; previous={}; prior=None
    if a.resume:
        for p in sorted(results_dir.glob('*/summary.json'),reverse=True):
            try:
                old=json.loads(p.read_text(encoding='utf-8'))
                if old.get('fingerprint')==key: prior=p.parent; previous={r['file']:r for r in old['results'] if r['status']=='PASS'}; break
            except (ValueError,OSError,KeyError): continue
    def save(state):
        totals={k:sum(r.get(k) or 0 for r in rows) for k in ['tests','pass','fail','cancelled','skipped','todo']}
        atomic_json(out/'summary.json',{'runner_version':VERSION,'fingerprint':key,'state':state,'planned_files':len(plan),'completed_files':len(rows),'counts':{s:sum(r['status']==s for r in rows) for s in ['PASS','FAIL','TIMEOUT','BLOCKED','INCOMPLETE','INTERRUPTED']},'test_totals':totals,'independent_uat':'NOT_RUN','results':rows})
        tmp=out/'summary.csv.tmp'
        with tmp.open('w',newline='',encoding='utf-8-sig') as f:
            w=csv.DictWriter(f,fieldnames=FIELDS); w.writeheader(); w.writerows([{k:r.get(k) for k in FIELDS} for r in rows])
        os.replace(tmp,out/'summary.csv')
    save('RUNNING'); print('Evidence:',out,flush=True)
    print(f'Node {node_version} | Pillow {pillow} | {len(plan)} files | isolated regression only',flush=True)
    if prior: print('Resume candidate:',prior,flush=True)
    start=time.monotonic(); state='BLOCKED'
    try:
        # Verify every manifest-listed source file and copy only that data. No live DB or unlisted files.
        with tempfile.TemporaryDirectory(prefix='Tavora EA312 QA v4 ') as temp:
            root=Path(temp)/'source'; root.mkdir()
            print('Verifying and copying source...',flush=True)
            for rel,info in files.items():
                src=(source/rel).resolve(); dst=(root/rel).resolve()
                if source not in src.parents or root not in dst.parents or not src.is_file() or src.is_symlink(): raise RuntimeError('Unsafe or missing manifest entry: '+rel)
                if src.stat().st_size!=info['bytes'] or sha(src)!=info['sha256']: raise RuntimeError('Source integrity mismatch: '+rel)
                dst.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(src,dst)
                if sha(dst)!=info['sha256']: raise RuntimeError('Copy integrity mismatch: '+rel)
            shutil.copy2(manifest_path,root/manifest_path.name)
            # Run the native verifier too; detects extra source files according to project policy.
            for tag,loc in [('source',source),('copy',root)]:
                status,rc,_=run_logged([node,'scripts/ea312-package-integrity.mjs','verify'],loc,out/f'{tag}-integrity.log',90,tag,env=env)
                if status=='INTERRUPTED': raise KeyboardInterrupt
                if status or rc!=0: raise RuntimeError(tag+' integrity verification failed')
            print(f'SOURCE / COPY INTEGRITY PASS ({len(files)} files)',flush=True)
            for i,(suite,rel) in enumerate(plan,1):
                logfile=out/'logs'/suite/(Path(rel).name+'.tap'); logfile.parent.mkdir(parents=True,exist_ok=True)
                label=f'[{i}/{len(plan)}] {suite}/{Path(rel).name}'
                print(f'\n{label} START | elapsed {time.monotonic()-start:.0f}s',flush=True)
                old=previous.get(rel); reused=False
                if old and prior and old.get('log'):
                    oldlog=(prior/old['log']).resolve()
                    if prior.resolve() in oldlog.parents and oldlog.is_file() and sha(oldlog)==old.get('log_sha256') and valid(counters(oldlog.read_text(encoding='utf-8',errors='replace'))):
                        shutil.copy2(oldlog,logfile); row=dict(old); row['log']=str(logfile.relative_to(out)); row['reason']='Reused verified v4 PASS'; reused=True
                if not reused:
                    if suite=='media' and pillow=='unavailable':
                        logfile.write_text('Python Pillow unavailable; media not run.\n',encoding='utf-8'); special,rc,seconds='BLOCKED',None,0
                    else:
                        special,rc,seconds=run_logged([node,'--experimental-strip-types','--test','--test-reporter=tap','--test-concurrency=1',rel],root,logfile,a.timeout,label,env=env)
                    c=counters(logfile.read_text(encoding='utf-8',errors='replace'))
                    status=special or ('PASS' if rc==0 and valid(c) else 'FAIL' if rc!=0 or any((c[k] or 0)>0 for k in ['fail','cancelled']) else 'INCOMPLETE')
                    row={'suite':suite,'file':rel,'status':status,**c,'seconds':seconds,'exit':rc,'log':str(logfile.relative_to(out)),'log_sha256':sha(logfile),'reason':special or ('TAP counters validated' if status=='PASS' else 'Check individual TAP log')}
                rows.append(row); save('RUNNING')
                passed=sum(r['status']=='PASS' for r in rows); failed=len(rows)-passed
                elapsed=time.monotonic()-start
                print(f'{label} {row["status"]} ({row.get("pass")}/{row.get("tests")}) | {passed} PASS / {failed} non-PASS files | {i/len(plan):.0%} done | elapsed {elapsed:.0f}s',flush=True)
                if row['status']=='INTERRUPTED': raise KeyboardInterrupt
            state='PASS' if len(rows)==len(plan) and all(r['status']=='PASS' for r in rows) else 'NOT_PASSED'
    except KeyboardInterrupt:
        state='INTERRUPTED'; print('\nInterrupted. Completed logs preserved.',flush=True)
    except Exception as e:
        state='BLOCKED'; (out/'runner-error.txt').write_text(f'{type(e).__name__}: {e}',encoding='utf-8'); print('RUNNER BLOCKED:',str(e),flush=True)
    finally: save(state)
    print(f'\nFINAL: {state} | {len(rows)}/{len(plan)} files recorded\nEvidence: {out}\nIndependent UAT NOT_RUN. Review logs before sharing; do not share private data.',flush=True)
    return 0 if state=='PASS' else 1

if __name__=='__main__': sys.exit(main())
