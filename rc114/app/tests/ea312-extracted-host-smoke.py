"""Run against a fresh extracted candidate directory. Linux/Node CLI only, not Windows UAT."""
from pathlib import Path
import subprocess, sys, time, urllib.request, json, signal
root=Path(sys.argv[1]).resolve()
if (root/'demo-data').exists(): raise SystemExit('Fresh extracted source required')
def run(*args):
    p=subprocess.run(['node',*args],cwd=root,capture_output=True,text=True,timeout=30)
    assert p.returncode==0,p.stderr[:300]
    return p.stdout
assert '"status": "MATCH"' in run('scripts/ea312-package-integrity.mjs','verify')
assert 'PREFLIGHT: READY' in run('scripts/beta-launch.mjs','--check','--manual-login')
assert not (root/'demo-data').exists()
print('PASS verified extracted source and read-only preflight',flush=True)
p=subprocess.Popen(['node','scripts/beta-launch.mjs','--manual-login'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    data=root/'demo-data/beta-restaurant-demo'; deadline=time.monotonic()+45
    while time.monotonic()<deadline:
        assert p.poll() is None,'launcher exited'
        try:
            if json.loads((data/'BETA_LOCAL_STATE.json').read_text())['status']=='READY': break
        except (OSError,ValueError,KeyError): pass
        time.sleep(.25)
    else: raise AssertionError('setup timeout')
    for path in ['/beta','/owner','/ops','/customer']:
        with urllib.request.urlopen('http://127.0.0.1:4310'+path,timeout=10) as r: assert r.status==200
    print('PASS localhost landing and three workspaces on fresh extracted source',flush=True)
finally:
    if p.poll() is None: p.send_signal(signal.SIGTERM)
    assert p.wait(timeout=20)==0
assert not (data/'RUNNING.lock').exists()
assert 'PREFLIGHT: READY' in run('scripts/beta-launch.mjs','--check','--manual-login')
assert '"status": "VERIFIED"' in run('scripts/ea76-beta-backup.mjs','integrity',str(data))
print('PASS graceful shutdown, existing preflight and cold integrity',flush=True)
