"""Disposable Linux host CLI smoke, not a Windows/phone test."""
from pathlib import Path
import subprocess,tempfile,json,signal,urllib.request
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='ea266-cli-') as tmp:
    data=Path(tmp)/'clean restaurant'; launch=['node','scripts/beta-launch.mjs']; report=['node','scripts/ea266-support-report.mjs',str(data)]
    def call(args,code=0):
        p=subprocess.run(args,cwd=root,capture_output=True,text=True,timeout=20)
        assert p.returncode==code,(p.returncode,p.stderr);return p.stdout
    assert 'PREFLIGHT: READY' in call(launch+['--check','--clean',str(data)])
    assert not data.exists();print('PASS preflight clean path is read-only')
    p=subprocess.Popen(launch+['--clean',str(data)],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        for line in p.stdout:
            if line.startswith('READY — '):break
        else:raise AssertionError('launcher did not reach READY')
        assert urllib.request.urlopen('http://127.0.0.1:4310/beta',timeout=5).status==200
        assert json.loads(call(report,1))['dataStatus']=='BLOCKED';print('PASS clean CLI startup, active lock report')
    finally:
        p.send_signal(signal.SIGTERM);p.wait(timeout=15)
    assert p.returncode==0 and not (data/'RUNNING.lock').exists()
    out=call(report);r=json.loads(out);assert r['profile']=='CLEAN' and str(data) not in out and r['integrityVerified'] is False;print('PASS graceful shutdown, sanitized cold report')
    assert 'PREFLIGHT: READY' in call(launch+['--check','--existing-data',str(data)]);print('PASS existing profile preflight')
    pending=data/'OPS_DEMO_LOCAL.json.next';pending.write_text('synthetic interrupted metadata');before=pending.read_bytes();r=json.loads(call(report,1));assert r['dataStatus']=='BLOCKED' and '.next' in r['detail'];assert 'PREFLIGHT: BLOCKED' in call(launch+['--check','--existing-data',str(data)],1);assert pending.read_bytes()==before;print('PASS interrupted metadata blocks CLI without changing evidence')
