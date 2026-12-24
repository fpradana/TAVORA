import type {AuthService} from '@tavora/auth-core';import type {CatalogVersion} from './index.js';
export const schema:string;export class CatalogService {constructor(auth:AuthService,options?:{dedicatedCharges?:boolean});get(t:string,token:string,o:string):Promise<CatalogVersion>;save(t:string,token:string,o:string,input:unknown):Promise<CatalogVersion>}
