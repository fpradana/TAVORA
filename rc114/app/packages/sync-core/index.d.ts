import type {AuthService} from '@tavora/auth-core';
export class SyncService {constructor(auth:AuthService);register(t:string,token:string,pem:unknown):Promise<unknown>;push(t:string,token:string,events:unknown):Promise<unknown>;pull(t:string,token:string,after?:number,limit?:number):Promise<unknown>}
