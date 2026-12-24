import {boundedJsonTransport} from './transport-deadline';
import {draftSchema,readDraft,saveDraft,reserveDraftCommand,type Draft,type DraftTx,type SavedDraft} from './waiter-draft';
import {acceptanceProfile} from './lab-profile';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import {getAuth,RequestError} from './auth';
import {queryCommerce,type Codes,type OrderRef} from './unified-commerce';
import {execute,makeCommand,scopeKey,inspectRecovery,requireDisplayedCommand,type Scope,type Command,type Journal} from './unified-core';
export const unifiedMode=()=>(__DEV__||acceptanceProfile())&&process.env.EXPO_PUBLIC_UNIFIED_LAB==='1';
export const unifiedBase=()=>{if(!unifiedMode())throw Error('Mode unified lab tidak aktif.');const base=(process.env.EXPO_PUBLIC_AUTH_API_URL??'').replace(/\/$/,'');if(base!=='http://127.0.0.1:4310')throw Error('Unified lab memerlukan ADB reverse port 4310.');return base;};
function identity(){const a=getAuth();if(!a||!a.session.deviceId||a.session.expiresAt<=Date.now())throw new RequestError(401,'Sesi perangkat tidak tersedia.');const s:Scope={...a.session,deviceId:a.session.deviceId};return {a,s,base:unifiedBase(),same:()=>getAuth()?.session.id===a.session.id&&a.session.expiresAt>Date.now()};}
const transport=boundedJsonTransport(fetch);
let opening:Promise<SQLite.SQLiteDatabase>|null=null;
function database(){if(!opening)opening=(async()=>{const d=await SQLite.openDatabaseAsync('tavora-unified-command-v1.db');await d.execAsync('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS pending(scope TEXT PRIMARY KEY,path TEXT NOT NULL,body TEXT NOT NULL);'+draftSchema);return d;})().catch(e=>{opening=null;throw e;});return opening;}
function adapter(d:SQLite.SQLiteDatabase):DraftTx{return {get:<T>(sql:string,...params:string[])=>d.getFirstAsync<T>(sql,...params),run:(sql,...params)=>d.runAsync(sql,...params)};}
async function atomic<T>(work:(tx:DraftTx)=>Promise<T>):Promise<T>{let result!:T;await (await database()).withExclusiveTransactionAsync(async tx=>{result=await work(adapter(tx));});return result;}
function commandJournal(expected?:string):Journal{return {async read(scope){return (await database()).getFirstAsync<Command>('SELECT scope,path,body FROM pending WHERE scope=?',scope);},async reserve(c){await atomic(tx=>reserveDraftCommand(tx,c,expected));},async clear(c){await (await database()).runAsync('DELETE FROM pending WHERE scope=? AND path=? AND body=?',c.scope,c.path,c.body);}};}
const journal=commandJournal();
export async function loadWaiterDraft():Promise<SavedDraft|null>{const {s,base,same}=identity();if(s.role!=='WAIT')throw Error('Akses ditolak.');const d=await readDraft(adapter(await database()),scopeKey(base,s));if(!same())throw Error('Sesi berubah.');return d;}
export async function persistWaiterDraft(expected:string|null,draft:Draft):Promise<SavedDraft>{const {s,base,same}=identity();if(s.role!=='WAIT')throw Error('Akses ditolak.');const result=await atomic(tx=>{if(!same())throw Error('Sesi berubah.');return saveDraft(tx,scopeKey(base,s),expected,Crypto.randomUUID(),draft);});if(!same())throw Error('Sesi berubah.');return result;}
export async function pendingCommand(){const {s,base,same}=identity();const result=await journal.read(scopeKey(base,s));if(!same())throw new RequestError(401,'Sesi berubah.');return result;}
let busy=false;
export async function commit(path:string,body:Record<string,unknown>,draftRevision?:string){const {s,base,a,same}=identity();if(busy)throw Error('Operasi sedang berjalan.');busy=true;try{if(await journal.read(scopeKey(base,s)))throw Error('Selesaikan command tertunda dahulu.');return await execute(commandJournal(draftRevision),makeCommand(base,s,path,body,Crypto.randomUUID()),base,s,a.token,transport,same);}finally{busy=false;}}
export async function recover(displayed:Command){const {s,base,a,same}=identity();if(busy)throw Error('Operasi sedang berjalan.');busy=true;try{const c=requireDisplayedCommand(await journal.read(scopeKey(base,s)),displayed);return await execute(journal,c,base,s,a.token,transport,same);}finally{busy=false;}}
export async function readUnified<T>(mod:string,action:string){const {s,base,a,same}=identity();if(!['shared','waiter','kitchen','catalog','shifts'].includes(mod)||!/^[a-zA-Z0-9_/-]+$/.test(action))throw Error('Route tidak valid.');const r=await transport(`${base}/api/v1/${mod}/${s.tenantId}/${action}`,{headers:{authorization:'Bearer '+a.token},redirect:'error'});const d=await r.json();if(!r.ok)throw new RequestError(r.status,d.code??'REQUEST_FAILED');if(!same())throw new RequestError(401,'Sesi berubah.');return d as T;}

export async function reconcilePending(displayed:Command,op:'status'|'request',reason?:string){const {s,base,a,same}=identity();if(busy)throw Error('Operasi sedang berjalan.');busy=true;try{const c=requireDisplayedCommand(await journal.read(scopeKey(base,s)),displayed);return await inspectRecovery(journal,c,base,s,a.token,op,reason,transport,same);}finally{busy=false;}}

// Read-only checks do not enter the durable mutation journal. Session is rechecked after each response.
export async function checkCommerce(ref:OrderRef,codes:Codes){const {s,base,a,same}=identity();if(s.role!=='CASH')throw Error('Akses ditolak.');const call=async(path:string,body?:Record<string,unknown>)=>{const r=await transport(`${base}/api/v1/${path}`,{method:body?'POST':'GET',headers:{authorization:'Bearer '+a.token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error'});const d=await r.json();if(!r.ok)throw new RequestError(r.status,d.code??'REQUEST_FAILED');if(!same())throw Error('Sesi berubah.');return d;};return queryCommerce(ref,codes,s.tenantId,call);}
