"""Actual Linux CLI/HTTP smoke, disposable synthetic data only, no credential output."""
from pathlib import Path
import subprocess, tempfile, json, urllib.request, urllib.error, time, signal
ROOT=Path(__file__).resolve().parents[1]

def get(path,body=None):
    req=urllib.request.Request('http://127.0.0.1:4310'+path,data=None if body is None else json.dumps(body).encode(),headers={} if body is None else {'Content-Type':'application/json'})
    try:r=urllib.request.urlopen(req,timeout=3)
    except urllib.error.HTTPError as e:r=e
    with r:return r.status,r.read()

def run(args,check):
    p=subprocess.Popen(['node','scripts/beta-launch.mjs',*args],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(160):
            if p.poll() is not None:raise AssertionError('launcher exited before ready')
            try:
                if get('/beta')[0]==200 and get('/api/v1/customer/menu')[0]!=503:break
            except (OSError,urllib.error.URLError):pass
            time.sleep(.15)
        else:raise AssertionError('startup timeout')
        check()
    finally:
        if p.poll() is None:p.send_signal(signal.SIGTERM);p.wait(timeout=20)
        assert p.returncode==0,p.returncode

with tempfile.TemporaryDirectory(prefix='ea200-cli-') as d:
    data=Path(d)/'demo'
    # Seed a demo profile using normal backend, not fake fixture files.
    subprocess.run(['node','--input-type=module','-e',"import {startBeta} from './scripts/beta-local.mjs';const r=await startBeta(process.argv[1],{port:0});await r.close();",str(data)],cwd=ROOT,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    before=(data/'BETA_LOCAL_STATE.json').read_bytes()
    creds=json.loads((data/'OPS_DEMO_LOCAL.json').read_text())
    def existing():
        assert get('/beta-api/demo-roles')[0]==404
        status,body=get('/api/v1/identity/'+creds['tenantId']+'/login',{'outletId':creds['outletId'],**creds['actors']['owner']})
        assert status==200 and json.loads(body).get('token')
        assert b'EA200' in get('/beta')[1]
    run(['--existing-data',str(data)],existing)
    assert (data/'BETA_LOCAL_STATE.json').read_bytes()==before and not (data/'RUNNING.lock').exists()
    print('PASS actual CLI existing-data disables quick login, credential login works, clean shutdown',flush=True)
    p=subprocess.run(['node','scripts/beta-launch.mjs','--check','--clean',str(data)],cwd=ROOT,capture_output=True,text=True)
    assert p.returncode==1 and 'PREFLIGHT: BLOCKED' in p.stdout and (data/'BETA_LOCAL_STATE.json').read_bytes()==before
    print('PASS actual CLI preflight rejects demo-to-clean conversion, marker unchanged',flush=True)
