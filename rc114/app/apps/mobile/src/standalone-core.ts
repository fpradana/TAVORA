// Pure on-device QA authority. Synthetic data only; never a server or production credential.
import type {CashScope} from './offline-access-core';
export type Fixture={lane:Record<string,unknown>&{catalogVersion:number};catalog:{version:number;catalog:unknown}};
export function fixtureRequest(fixture:Fixture,stream:string){return async(op:string):Promise<unknown>=>{
  if(op==='lane')return {...fixture.lane,streamId:stream};
  if(op==='catalog')return fixture.catalog;
  if(op==='register')return {streamId:stream};
  throw Error('STANDALONE_QA_NO_SERVER');
};}
export function leasePayload(input:{id:string;scope:CashScope;stream:string;catalogVersion:number;keyFingerprint:string;now:number}){
  const {id,scope,stream,catalogVersion,keyFingerprint,now}=input;
  return JSON.stringify({version:1,id,scope,stream,catalogVersion,keyFingerprint,issuedAt:now,expiresAt:now+8*3600000});
}
