export class AuthError extends Error {code:string;status:number;constructor(code:string,status?:number)}
export interface Session {id:string;tenantId:string;outletId:string;userId:string;deviceId:string|null;username:string;name:string;role:string;capabilities:string[];expiresAt:number}
export interface Q {run(sql:string,...args:unknown[]):Promise<unknown>;get(sql:string,...args:unknown[]):Promise<any>;all(sql:string,...args:unknown[]):Promise<any[]>}
export interface DB {tx<T>(tenant:string,fn:(q:Q)=>Promise<T>):Promise<T>}
export function validUUID(v:unknown):v is string;
export function constantEqual(a:unknown,b:unknown):boolean;
export class AuthService {
 constructor(db:DB,options?:{now?:()=>number});
 provision(input:Record<string,unknown>):Promise<{tenantId:string;outletId:string;userId:string}>;
 login(t:string,input:Record<string,unknown>):Promise<{token:string;session:Session}>;
 me(t:string,raw:string):Promise<Session>;logout(t:string,raw:string):Promise<unknown>;
 company(t:string,raw:string):Promise<unknown>;updateCompany(t:string,raw:string,input:Record<string,unknown>):Promise<unknown>;
 outlets(t:string,raw:string):Promise<unknown>;createOutlet(t:string,raw:string,input:Record<string,unknown>):Promise<unknown>;updateOutlet(t:string,raw:string,o:string,input:Record<string,unknown>):Promise<unknown>;
 users(t:string,raw:string,o:string):Promise<unknown>;createUser(t:string,raw:string,o:string,input:Record<string,unknown>):Promise<unknown>;setRole(t:string,raw:string,o:string,u:string,role:unknown):Promise<unknown>;removeAccess(t:string,raw:string,o:string,u:string):Promise<unknown>;
 devices(t:string,raw:string,o:string):Promise<unknown>;enroll(t:string,raw:string,o:string,input:Record<string,unknown>):Promise<unknown>;revoke(t:string,raw:string,o:string,d:string):Promise<unknown>;auditList(t:string,raw:string,o:string):Promise<unknown>;
}
