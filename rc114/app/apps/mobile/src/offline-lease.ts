import type {CashScope} from './offline-access-core';
export type LeaseEnvelope=Readonly<{publicKey:string;payload:string;signature:string}>;
export type Lease=Readonly<{version:1;id:string;scope:CashScope;stream:string;catalogVersion:number;keyFingerprint:string;issuedAt:number;expiresAt:number}>;
const hex=(s:unknown,n:number)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const uuid=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const fail=():never=>{throw Error('OFFLINE_SIGNED_LEASE_INVALID');};
export async function validateLease(proof:string,pinned:string,scope:CashScope,stream:string,now:number,verify:(signature:string,payload:string,key:string)=>boolean|Promise<boolean>):Promise<Lease>{
 if(typeof proof!=='string'||proof.length>4096||!hex(pinned,64)||!Number.isSafeInteger(now))return fail();
 let e:LeaseEnvelope,g:Lease;try{e=JSON.parse(proof);g=JSON.parse(e.payload);}catch{return fail();}
 if(!e||e.publicKey!==pinned||!hex(e.signature,128)||typeof e.payload!=='string'||!await verify(e.signature,e.payload,pinned))return fail();
 if(!g||g.version!==1||!uuid(g.id)||!g.scope||g.scope.role!=='CASH'||scope.role!=='CASH'||!(['tenantId','outletId','userId','deviceId'] as const).every(k=>uuid(g.scope[k])&&g.scope[k]===scope[k])||g.stream!==stream||!hex(stream,40)||!hex(g.keyFingerprint,64)||!Number.isSafeInteger(g.catalogVersion)||g.catalogVersion<1||!Number.isSafeInteger(g.issuedAt)||!Number.isSafeInteger(g.expiresAt)||g.issuedAt<0||g.expiresAt<=g.issuedAt||g.expiresAt-g.issuedAt>8*3600000||now<g.issuedAt||now>=g.expiresAt)return fail();
 return Object.freeze({...g,scope:Object.freeze({...g.scope})});
}
