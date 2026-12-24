"""Actual Linux launcher/HTTP smoke using a disposable package demo-data directory."""
from pathlib import Path
import subprocess,urllib.request,urllib.error,json,signal,shutil
ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'demo-data'/'beta-restaurant-demo'
assert not DATA.exists(),'Refusing to touch existing demo directory'
base='http://127.0.0.1:4310'
def run(args,expected):
 p=subprocess.Popen(['node','scripts/beta-launch.mjs',*args],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  for line in p.stdout:
   if line.startswith('READY — '):break
  else:raise AssertionError('Launcher did not reach READY')
  try:r=urllib.request.urlopen(base+'/beta-api/demo-roles',timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:assert r.status==expected;data=json.loads(r.read());assert ('enabled' in data)==(expected==200)
  assert urllib.request.urlopen(base+'/beta',timeout=5).status==200
 finally:
  p.send_signal(signal.SIGTERM);p.wait(timeout=15)
 assert p.returncode==0;assert not (DATA/'RUNNING.lock').exists()
try:
 run([],404);print('PASS main launcher default manual login; graceful stop')
 run(['--quick-demo-login'],200);print('PASS explicit local quick demo login; graceful stop')
 run(['--existing-data',str(DATA)],404);print('PASS explicit existing-data manual login after quick demo; graceful stop')
 p=subprocess.run(['node','scripts/beta-launch.mjs','--quick-demo-login','--existing-data',str(DATA)],cwd=ROOT,capture_output=True,text=True,timeout=10);assert p.returncode!=0 and 'QUICK_LOGIN_REQUIRES_LOCAL_DEMO' in p.stderr;print('PASS incompatible quick login rejected')
finally:
 if DATA.exists() and not (DATA/'RUNNING.lock').exists():shutil.rmtree(DATA)
