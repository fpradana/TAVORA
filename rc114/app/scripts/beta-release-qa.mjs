// Synthetic release gate; no tester database is used.
import {readFileSync,readdirSync,mkdirSync,writeFileSync,createWriteStream,existsSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const suites=JSON.parse(readFileSync(join(root,'scripts/beta-release-suites.json'),'utf8'));
const all=Object.values(suites).flat();
const actual=readdirSync(join(root,'tests')).filter(s=>s.endsWith('.test.mjs')).map(s=>'tests/'+s).sort();
if(new Set(all).size!==all.length||JSON.stringify([...all].sort())!==JSON.stringify(actual))throw Error('QA_MANIFEST_MISMATCH: update suite manifest');
const args=process.argv.slice(2);if(args.length>1||args.length&&!['--critical','--extended','--media'].includes(args[0]))throw Error('Usage: beta-release-qa.mjs [--critical|--extended|--media]');
const chosen=args.length?[args[0].slice(2)]:Object.keys(suites);
const out=join(root,'qa-results','release-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid);mkdirSync(out,{recursive:true});
const env={...process.env};const localPy=join(root,'.image-studio',process.platform==='win32'?'Scripts/python.exe':'bin/python');const py=env.TAVORA_IMAGE_PYTHON||(existsSync(localPy)?localPy:process.platform==='win32'?'python':'python3');env.TAVORA_IMAGE_PYTHON=py;
const result={node:process.version,platform:process.platform,scope:args.length?'PARTIAL_SELECTION':'ALL_NODE_TEST_FILES',suites:{}};
function save(){writeFileSync(join(out,'summary.json'),JSON.stringify(result,null,2)+'\n');}
for(const name of chosen){
 if(name==='media'&&spawnSync(py,['-c','from PIL import Image; import PIL'],{cwd:root,stdio:'ignore',timeout:15000}).status!==0){result.suites[name]={status:'BLOCKED',reason:'Python/Pillow unavailable; run SETUP_IMAGE_STUDIO.cmd',files:suites[name].length};console.log('MEDIA BLOCKED: Python/Pillow unavailable');save();continue;}
 const logfile=join(out,name+'.tap');const log=createWriteStream(logfile);console.log('Running '+name+' ('+suites[name].length+' files)...');result.suites[name]={status:'RUNNING',files:suites[name].length};save();
 const p=spawn(process.execPath,['--experimental-strip-types','--test','--test-concurrency=4',...suites[name]],{cwd:root,env,stdio:['ignore','pipe','pipe']});
 p.stdout.on('data',d=>log.write(d));p.stderr.on('data',d=>log.write(d));
 let code=null,signal=null,error=null;try{[code,signal]=await once(p,'close');}catch(e){error=e.message;}
 log.end();await once(log,'finish');const raw=readFileSync(logfile,'utf8');const number=k=>{const m=raw.match(new RegExp('^# '+k+' (\\d+)\\s*$','m'));return m?Number(m[1]):null;};
 const tests=number('tests'),pass=number('pass'),fail=number('fail'),skip=number('skipped'),todo=number('todo'),cancelled=number('cancelled');
 const status=code===0&&tests!==null&&tests>0&&pass===tests&&fail===0&&skip===0&&todo===0&&cancelled===0?'PASS':code!==null&&code!==0?'FAIL':'INCOMPLETE';
 result.suites[name]={status,files:suites[name].length,tests,pass,fail,skip,todo,cancelled,exitCode:code,signal,error,log:name+'.tap'};save();console.log(name+': '+status+' ('+(pass??'?')+'/'+(tests??'?')+')');
}
result.status=chosen.every(n=>result.suites[n]?.status==='PASS')?(args.length?'SELECTED_SUITES_PASS':'ALL_NODE_SUITES_PASS'):'NOT_PASSED';save();console.log('Result: '+result.status+'\nPrivate QA evidence: '+out+'\nBrowser, Windows host, printer, Android and AI inference are separate gates.');process.exitCode=result.status==='NOT_PASSED'?1:0;
