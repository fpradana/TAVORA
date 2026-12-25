import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {ed25519} from '@noble/curves/ed25519';
import {pbkdf2Async} from '@noble/hashes/pbkdf2';
import {sha256} from '@noble/hashes/sha256';
import {offlineWorkspace,sqliteAdapter,type Workspace} from '@tavora/poc-core/offline-workspace';
import fixtureJson from './standalone-fixture.json';
import {fixtureRequest,leasePayload,type Fixture} from './standalone-core';
import {standaloneProfile} from './standalone-profile';
import {streamFor,deviceKeyVault,devicePublicKey,unlockOfflinePIN} from './offline';
import {access,pinOfflineIssuer} from './offline-access';
import {validOfflinePIN,type CashScope} from './offline-access-core';
const fixture=fixtureJson as unknown as Fixture;
const options={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
const name='tavora.qa.standalone.v1';
export type Role='cashier'|'manager'|'owner';
type Verifier={salt:string;hash:string};
export type QaDevice={version:1;tenantId:string;outletId:string;deviceId:string;users:Record<Role,string>;issuerSeed:string;cashierReady:boolean;pins:{manager?:Verifier;owner?:Verifier}};
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const fromHex=(s:string)=>Uint8Array.from(s.match(/../g)!,x=>parseInt(x,16));
const bytes=(s:string)=>Uint8Array.from(encodeURIComponent(s).match(/%[A-Fa-f0-9]{2}|./g)??[],x=>x[0]==='%'?parseInt(x.slice(1),16):x.charCodeAt(0));
const digest=(s:string)=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,s);
const random=async()=>hex(await Crypto.getRandomBytesAsync(32));
const assertQa=()=>{if(!standaloneProfile())throw Error('STANDALONE_QA_ONLY');};
const save=(d:QaDevice)=>SecureStore.setItemAsync(name,JSON.stringify(d),options);
export async function readDevice():Promise<QaDevice|null>{assertQa();const raw=await SecureStore.getItemAsync(name,options);return raw?JSON.parse(raw) as QaDevice:null;}
const scopeOf=(d:QaDevice):CashScope=>({tenantId:d.tenantId,outletId:d.outletId,userId:d.users.cashier,deviceId:d.deviceId,role:'CASH'});
async function withLedger<T>(d:QaDevice,create:boolean,work:(w:Workspace,stream:string)=>Promise<T>):Promise<T>{
  const stream=await streamFor(scopeOf(d));
  const raw=await SQLite.openDatabaseAsync('tavora-offline-'+stream+'.db',{useNewConnection:true});
  await raw.execAsync('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;');
  const db=sqliteAdapter(raw,assertQa);
  try{return await work(await offlineWorkspace({db,stream,crypto:{hash:digest},id:Crypto.randomUUID,request:fixtureRequest(fixture,stream),guard:assertQa,existingOnly:!create,keyVault:deviceKeyVault('tavora.offline.'+stream,assertQa,!create)}),stream);}
  finally{await db.dispose();}
}
export async function activateDevice():Promise<QaDevice>{
  let d=await readDevice();
  if(!d){d={version:1,tenantId:Crypto.randomUUID(),outletId:Crypto.randomUUID(),deviceId:Crypto.randomUUID(),users:{cashier:Crypto.randomUUID(),manager:Crypto.randomUUID(),owner:Crypto.randomUUID()},issuerSeed:await random(),cashierReady:false,pins:{}};await save(d);}
  await withLedger(d,true,async()=>{});
  return d;
}
// Issues a new signed 8 hour permit and PIN. Existing ledger and device key are kept.
export async function setCashierPIN(pin:string){
  if(!validOfflinePIN(pin))throw Error('PIN harus 8 digit dan tidak berurutan/berulang.');
  const d=await activateDevice(),scope=scopeOf(d),stream=await streamFor(scope),publicKey=await devicePublicKey('tavora.offline.'+stream);
  if(!publicKey)throw Error('OFFLINE_KEY_MISSING');
  const now=Date.now(),seed=fromHex(d.issuerSeed);
  const payload=leasePayload({id:Crypto.randomUUID(),scope,stream,catalogVersion:fixture.lane.catalogVersion,keyFingerprint:await digest(publicKey),now});
  const proof=JSON.stringify({publicKey:hex(ed25519.getPublicKey(seed)),payload,signature:hex(ed25519.sign(bytes(payload),seed))});
  await pinOfflineIssuer(proof,scope,stream);
  await access.install(scope,stream,now+8*3600000,pin,async()=>{assertQa();},proof);
  await save({...d,cashierReady:true});
  await unlockOfflinePIN(pin);
}
const derive=async(pin:string,salt:string)=>hex(await pbkdf2Async(sha256,pin,salt,{c:210000,dkLen:32}));
export async function setSupervisorPIN(role:'manager'|'owner',pin:string){
  if(!validOfflinePIN(pin))throw Error('PIN harus 8 digit dan tidak berurutan/berulang.');
  const d=await activateDevice(),salt=await random();
  await save({...d,pins:{...d.pins,[role]:{salt,hash:await derive(pin,salt)}}});
}
export async function supervisorSummary(role:'manager'|'owner',pin:string){
  const d=await readDevice(),v=d?.pins[role];
  if(!d||!v||await derive(pin,v.salt)!==v.hash)throw Error('PIN salah.');
  return withLedger(d,false,w=>w.status());
}
