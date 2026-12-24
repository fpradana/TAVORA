"""Explicit one-time model preparation; never run automatically on upload."""
import hashlib, os, urllib.request
from pathlib import Path
model = Path(__file__).resolve().parents[1]/'.image-studio'/'models'/'u2netp.onnx'
model.parent.mkdir(parents=True, exist_ok=True)
expected='8e83ca70e441ab06c318d82300c84806'
def valid(p): return p.is_file() and hashlib.md5(p.read_bytes()).hexdigest()==expected
if not valid(model):
    tmp=model.with_suffix('.download')
    try:
        with urllib.request.urlopen('https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx',timeout=60) as r:
            data=r.read(16*1024*1024+1)
        if len(data)>16*1024*1024: raise RuntimeError('Model too large')
        tmp.write_bytes(data)
        if not valid(tmp): raise RuntimeError('Model checksum mismatch')
        tmp.replace(model)
    finally: tmp.unlink(missing_ok=True)
# Load the actual CPU session to catch dependency errors during setup.
os.environ['U2NET_HOME']=str(model.parent)
os.environ['REMBG_HOME']=str(model.parent)
os.environ.pop('MODEL_CHECKSUM_DISABLED',None)
from rembg import new_session
new_session('u2netp',providers=['CPUExecutionProvider'])
print('Local U2-Netp model ready')
