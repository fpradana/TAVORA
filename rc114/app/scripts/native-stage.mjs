// Build a reproducible mobile-only npm workspace from the canonical monorepo.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const scopes = ['apps/mobile','packages/domain','packages/ui','packages/poc-core','packages/catalog-core'];
const skip = new Set(['node_modules','.expo','.next','android','ios','coverage','dist','build','.git','expo-env.d.ts','package-lock.json']);
const digest = b => createHash('sha256').update(b).digest('hex');
function allowed(name){return !skip.has(name) && (!name.startsWith('.env') || name === '.env.example') && !/\.(db|sqlite)([.-].*)?$/i.test(name) && !/credentials|\.pem$|\.p12$|\.jks$|\.keystore$/i.test(name);}
function gather(base, rel, files){const path=join(base,rel),s=lstatSync(path);if(s.isSymbolicLink())throw Error('SOURCE_SYMLINK:'+rel);if(s.isDirectory()){for(const n of readdirSync(path).sort())if(allowed(n))gather(base,rel+'/'+n,files);}else if(s.isFile())files.set(rel,readFileSync(path));else throw Error('UNSUPPORTED_FILE:'+rel);}
export function buildPlan(base){const files=new Map();const manifest=JSON.parse(readFileSync(join(base,'package.json'),'utf8'));for(const path of scopes)gather(base,path,files);for(const path of ['tsconfig.base.json'])gather(base,path,files);const packages=new Map(scopes.map(s=>{const p=JSON.parse(files.get(s+'/package.json'));return [p.name,p.version];}));for(const s of scopes){const p=JSON.parse(files.get(s+'/package.json'));for(const [name,version] of Object.entries({...p.dependencies,...p.devDependencies,...p.peerDependencies})){if(name.startsWith('@tavora/')&&packages.get(name)!==version)throw Error('WORKSPACE_DEPENDENCY_MISMATCH:'+name);}}
const pkg={name:'tavora-mobile-lab',version:manifest.version,private:true,type:'module',workspaces:scopes,engines:manifest.engines,devDependencies:{typescript:manifest.devDependencies.typescript},overrides:manifest.overrides?.["@expo/fingerprint"]?{"@expo/fingerprint":manifest.overrides["@expo/fingerprint"]}:undefined};files.set('package.json',Buffer.from(JSON.stringify(pkg,null,2)+'\n'));files.set('.gitignore',Buffer.from('node_modules/\n.env\n.env.*\n!.env.example\n.expo/\napps/mobile/android/\napps/mobile/ios/\n'));const hashes=Object.fromEntries([...files].sort(([a],[b])=>a.localeCompare(b)).map(([p,b])=>[p,digest(b)]));return {files,marker:{format:1,version:manifest.version,hashes}};}
// Only known build outputs may exist outside the hashed canonical source tree.
// Do not allow an extra Expo route, configuration file, or module to shadow source.
function verifyStageTree(target,marker){
 const expected=new Set(Object.keys(marker.hashes));
 const dirs=new Set();for(const rel of expected){const parts=rel.split('/');for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join('/'));}
 const generatedDirs=new Set(['node_modules','apps/mobile/android','apps/mobile/ios','apps/mobile/.expo',...scopes.map(s=>s+'/node_modules')]);
 const generatedFiles=new Set(['.tavora-stage.json','package-lock.json','apps/mobile/expo-env.d.ts']);
 function walk(rel=''){for(const name of readdirSync(join(target,rel)).sort()){
  const key=rel?rel+'/'+name:name;const stat=lstatSync(join(target,key));
  if(stat.isSymbolicLink())throw Error('STAGE_FILE_CHANGED:'+key);
  if(generatedDirs.has(key)&&stat.isDirectory())continue;
  if(generatedFiles.has(key)&&stat.isFile())continue;
  if(stat.isDirectory()&&dirs.has(key)){walk(key);continue;}
  if(stat.isFile()&&expected.has(key))continue;
  throw Error('STAGE_UNEXPECTED_FILE:'+key);
 }}walk();
}
function verify(target,marker){const p=join(target,'.tavora-stage.json');if(!existsSync(p)||lstatSync(p).isSymbolicLink())throw Error('UNMANAGED_STAGE');const actual=JSON.parse(readFileSync(p,'utf8'));if(JSON.stringify(actual)!==JSON.stringify(marker))throw Error('STAGE_SOURCE_CHANGED: preserve existing directory and prepare a new one');for(const [rel,hash] of Object.entries(marker.hashes)){const f=join(target,rel);let cursor=target;for(const part of rel.split('/')){cursor=join(cursor,part);if(!existsSync(cursor)||lstatSync(cursor).isSymbolicLink())throw Error('STAGE_FILE_CHANGED:'+rel);}if(digest(readFileSync(f))!==hash)throw Error('STAGE_FILE_CHANGED:'+rel);}verifyStageTree(target,marker);return {status:'verified',files:Object.keys(marker.hashes).length,version:marker.version};}
export function prepare(base,target){base=resolve(base);target=resolve(target);if(target===base||scopes.some(s=>target===join(base,s)||target.startsWith(join(base,s)+sep)))throw Error('INVALID_STAGE_PATH');const {files,marker}=buildPlan(base);if(existsSync(target)){if(lstatSync(target).isSymbolicLink())throw Error('UNMANAGED_STAGE');return verify(target,marker);}const parent=resolve(target,'..');mkdirSync(parent,{recursive:true});const temp=mkdtempSync(join(parent,'.stage-'));try{for(const [rel,b] of files){const p=join(temp,rel);mkdirSync(resolve(p,'..'),{recursive:true});writeFileSync(p,b,{flag:'wx'});}writeFileSync(join(temp,'.tavora-stage.json'),JSON.stringify(marker,null,2)+'\n',{flag:'wx'});renameSync(temp,target);return verify(target,marker);}finally{if(existsSync(temp))rmSync(temp,{recursive:true,force:true});}}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const report=prepare(root,join(root,'.native-lab','mobile'));console.log(JSON.stringify(report));console.log('Mobile-only workspace: .native-lab/mobile (no server dependencies or credentials)');}catch(e){console.error(e.message);process.exitCode=1;}}
