// The frozen auth-core declaration omits these reviewed runtime exports/hooks.
// Keep the production boundary's additional contracts here; no shared code or package changes.
import * as core from '../../rc114/app/packages/auth-core/index.js';

/** @typedef {import('../../rc114/app/packages/auth-core/index.js').Session} Session */
/** @typedef {Omit<import('../../rc114/app/packages/auth-core/index.js').Q,'run'> & {run:(sql:string,...args:unknown[])=>Promise<{changes:number|bigint}>}} HubQuery */
/** @typedef {{tenantId:string,outletId:string,userId:string}} ProvisionResult */
/** @typedef {{allocate:(q:HubQuery,tenantId:string,resource:string)=>Promise<void>,beforeProvision:(q:HubQuery,input:Record<string,string>)=>Promise<void>,afterProvision:(q:HubQuery,input:Record<string,string>,result:ProvisionResult)=>Promise<void>}} ProvisioningPolicy */
/** @typedef {import('../../rc114/app/packages/auth-core/index.js').AuthService & {authorized:<T>(tenantId:string,token:string,fn:(q:HubQuery,session:Session)=>Promise<T>)=>Promise<T>,audit:(q:HubQuery,tenantId:string,actorId:string,action:string,targetId:string,outletId?:string)=>Promise<void>}} ReviewedAuthService */

/** @typedef {{digest:(value:string)=>string,AuthService:new (db:import('../../rc114/app/packages/auth-core/index.js').DB,options:{now:()=>number,provisioningPolicy:ProvisioningPolicy})=>ReviewedAuthService}} ReviewedExports */
const reviewed = /** @type {ReviewedExports} */ (/** @type {unknown} */ (core));
export const { digest, AuthService } = reviewed;
export const { AuthError, constantEqual, validUUID } = core;
