// Guard the local synthetic pilot against accidental path redirection. Not a sandbox against a hostile local administrator.
import {lstatSync,readdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
const owned=new Set(['BETA_LOCAL_STATE.json','control.sqlite','control.sqlite-wal','control.sqlite-shm','control.sqlite-journal','OPERATOR_LOCAL.json','OPS_DEMO_LOCAL.json','OFFLINE_MOBILE_LOCAL.json','RICH_DEMO_HISTORY.json','COMMERCIAL_DEMO_HISTORY.json','LIVE_DEMO_STATE.json']);
const canonical=new Map([...owned].map(name=>[name.toLowerCase(),name]));
export function inspectPathChain(dir){
 const path=resolve(dir);let cursor=path;
 while(true){let s;try{s=lstatSync(cursor);}catch(e){if(e.code!=='ENOENT')throw e;}
  if(s&&!s.isDirectory())throw Error('BETA_DIRECTORY_NOT_REGULAR');
  const parent=dirname(cursor);if(parent===cursor)break;cursor=parent;
 }
 return path;
}
export function inspectOwnedFiles(dir){
 for(const name of readdirSync(dir)){
  const folded=name.toLowerCase();
  if(folded.endsWith('.next')&&canonical.has(folded.slice(0,-5)))throw Error('BETA_INTERRUPTED_METADATA_WRITE');
  if(!canonical.has(folded))continue;
  if(canonical.get(folded)!==name)throw Error('BETA_UNSAFE_DATA_FILE');
  const s=lstatSync(join(dir,name));if(!s.isFile()||s.nlink!==1)throw Error('BETA_UNSAFE_DATA_FILE');
 }
}
