"""Synthetic DOM benchmark; optionally compare with EA206 app.js from a separate extraction."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json,statistics
ROOT=Path(__file__).resolve().parents[1]
paths={'EA212': ROOT/'apps/owner-lab/app.js'}
if len(sys.argv)>1: paths={'EA206':Path(sys.argv[1]),**paths}
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 p=browser.new_page(viewport={'width':1440,'height':960})
 for version,path in paths.items():
  lines=path.read_text().splitlines(); code='\n'.join(next(x for x in lines if x.startswith(prefix)) for prefix in ['const E=','const csvCell=','function table('])
  p.set_content('<main id="test"></main>')
  out=p.evaluate('''code=>{const mount=document.querySelector('#test');const run=new Function('mount',code+`\nconst rows=Array.from({length:2000},(_,i)=>({name:'Menu '+(2000-i),category:i%2?'Minuman':'Makanan',amount:(i*7919)%100000,ref:'REF-'+i}));const cols=[['Nama',r=>r.name],['Kategori',r=>r.category],['Nominal',r=>String(r.amount),true,r=>r.amount],['Aksi',r=>E('button',{},r.ref)]];const start=performance.now();const t=table(rows,cols);mount.append(t);const initialMs=performance.now()-start;const initialRows=t.querySelectorAll('tbody tr').length;const select=t.querySelector('[aria-label="Baris per halaman"]');select.value='25';select.dispatchEvent(new Event('change'));const search=t.querySelector('input[type=search]'),sort=t.querySelectorAll('.sort-head')[2];const samples={search:[],sort:[]};for(let i=0;i<13;i++){search.value=i%2?'menu makanan':'menu minuman';let a=performance.now();search.dispatchEvent(new Event('input'));let b=performance.now();sort.click();let c=performance.now();if(i){samples.search.push(b-a);samples.sort.push(c-b)}}return {initialMs,initialRows,samples,rows:[...t.querySelectorAll('tbody tr')].map(r=>r.textContent),count:t.querySelector('small').textContent};`);return run(mount)}''',code)
  results[version]=out
 browser.close()
if 'EA206' in results: assert results['EA206']['rows']==results['EA212']['rows'] and results['EA206']['count']==results['EA212']['count']
assert results['EA212']['initialRows']==25
for v in results.values():
 for kind,values in v['samples'].items():v[kind+'MedianMs']=round(statistics.median(values),2)
print(json.dumps(results,indent=2))
