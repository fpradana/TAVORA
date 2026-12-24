import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {pbkdf2Async} from '@noble/hashes/pbkdf2';
import {sha256} from '@noble/hashes/sha256';
import {useSyncExternalStore} from 'react';
import {ed25519} from '@noble/curves/ed25519';
import {validateLease} from './offline-lease';
import type {CashScope} from './offline-access-core';
import {createOfflineAccess} from './offline-access-core';
const options={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
const name='tavora.offline.access.v1';
const issuerName='tavora.offline.issuer.v1';
const fromHex=(s:string)=>Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));
const bytes=(s:string)=>Uint8Array.from(encodeURIComponent(s).match(/%[A-Fa-f0-9]{2}|./g)??[],x=>x[0]==='%'?parseInt(x.slice(1),16):x.charCodeAt(0));
const verifySignature=(sig:string,payload:string,key:string)=>ed25519.verify(fromHex(sig),bytes(payload),fromHex(key));
export async function verifyOfflineLease(proof:string,scope:CashScope,stream:string,now:number){const pinned=await SecureStore.getItemAsync(issuerName,options);if(!pinned)throw Error('OFFLINE_ISSUER_NOT_PINNED');return validateLease(proof,pinned,scope,stream,now,verifySignature);}
let pinTail=Promise.resolve();
export function pinOfflineIssuer(proof:string,scope:CashScope,stream:string){const task=pinTail.then(()=>pinIssuer(proof,scope,stream));pinTail=task.then(()=>{},()=>{});return task;}
async function pinIssuer(proof:string,scope:CashScope,stream:string){const key=JSON.parse(proof).publicKey;const prior=await SecureStore.getItemAsync(issuerName,options);if(prior&&prior!==key)throw Error('OFFLINE_ISSUER_CHANGED');const lease=await validateLease(proof,key,scope,stream,Date.now(),verifySignature);if(!prior){await SecureStore.setItemAsync(issuerName,key,options);if(await SecureStore.getItemAsync(issuerName,options)!==key)throw Error('OFFLINE_ISSUER_PERSIST_FAILED');}return lease;}
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export const access=createOfflineAccess({vault:{read:()=>SecureStore.getItemAsync(name,options),write:s=>SecureStore.setItemAsync(name,s,options),clear:()=>SecureStore.deleteItemAsync(name,options)},derive:async(pin,salt)=>hex(await pbkdf2Async(sha256,pin,salt,{c:210000,dkLen:32})),salt:async()=>hex(await Crypto.getRandomBytesAsync(32)),id:Crypto.randomUUID,now:Date.now,verifyLease:verifyOfflineLease});
const listeners=new Set<()=>void>();const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);}};
export const notifyAccess=()=>{for(const fn of listeners)fn();};
export const useOfflineAccess=()=>useSyncExternalStore(subscribe,access.current);
export function lockOffline(){access.lock();notifyAccess();}
let blocked=false;export const canUnlockOffline=()=>!blocked;export async function invalidateOffline(){lockOffline();blocked=true;await access.invalidate();blocked=false;}
