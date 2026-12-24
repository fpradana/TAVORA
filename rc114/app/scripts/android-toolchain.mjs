// Explicit, consistent local Android toolchain discovery; no installs or device mutation.
import {existsSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {homedir} from 'node:os';
export function supportedNode(version){const m=/^v?22\.(\d+)\.(\d+)$/.exec(version);return !!m&&Number(m[1])>=13;}
export function javaMajor(output){const m=/\b(?:openjdk|java) version "(\d+)(?:\.\d+)*[^"]*"/.exec(output);if(!m)throw Error('JAVA_VERSION_UNRECOGNIZED');return Number(m[1]);}
export function discoverSdk(env=process.env,{platform=process.platform,home=homedir(),exists=existsSync,canonical=realpathSync}={}){
  const explicit=[env.ANDROID_HOME,env.ANDROID_SDK_ROOT].filter(Boolean);
  const normalize=p=>{const abs=resolve(p);return exists(abs)?canonical(abs):abs;};
  const key=p=>platform==='win32'?p.toLowerCase():p;
  if(explicit.length){
    const roots=explicit.map(normalize);
    if(new Set(roots.map(key)).size!==1)throw Error('ANDROID_SDK_ROOT_CONFLICT');
    if(!exists(roots[0]))throw Error('ANDROID_SDK_CONFIGURED_ROOT_MISSING');
    return {root:roots[0],source:'configured'};
  }
  const candidates=platform==='win32'?[env.LOCALAPPDATA&&join(env.LOCALAPPDATA,'Android','Sdk')]:platform==='darwin'?[join(home,'Library','Android','sdk')]:[join(home,'Android','Sdk'),join(home,'Android','sdk')];
  const found=[...new Map(candidates.filter(p=>p&&exists(p)).map(p=>{const real=normalize(p);return [key(real),real];})).values()];
  if(found.length>1)throw Error('ANDROID_SDK_AUTO_DISCOVERY_AMBIGUOUS');
  if(!found.length)throw Error('ANDROID_SDK_ROOT_NOT_FOUND');
  return {root:found[0],source:'standard-location'};
}
export function sdkAdb(sdk,{platform=process.platform,exists=existsSync}={}){
  const p=join(sdk,'platform-tools',platform==='win32'?'adb.exe':'adb');
  if(!exists(p))throw Error('ANDROID_PLATFORM_TOOLS_MISSING');
  return p;
}
export function javaCommand(env=process.env,{platform=process.platform,exists=existsSync,compiler=false}={}){
  const name=compiler?'javac':'java';
  if(!env.JAVA_HOME)return name;
  const p=join(resolve(env.JAVA_HOME),'bin',platform==='win32'?name+'.exe':name);
  if(!exists(p))throw Error('JAVA_HOME_INVALID');
  return p;
}
export function toolchainEnvironment(env,sdk){
  // Gradle, Expo and artifact verification all use the same SDK.
  return {...env,ANDROID_HOME:sdk,ANDROID_SDK_ROOT:sdk};
}
export function safeDiagnostic(error){
  const message=String(error?.message??'');
  // Only known diagnostic identifiers, never raw OS errors, paths, command output or secrets.
  const match=/^([A-Z][A-Z0-9_]{2,})(?=[: ]|$)/.exec(message);
  return match?match[1]:'UNEXPECTED_ERROR';
}
