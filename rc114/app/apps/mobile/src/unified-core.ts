import type {JsonTransport} from './transport-deadline';
// Pure transport and durable command protocol. No React Native dependencies.
export type Scope = {tenantId:string;outletId:string;userId:string;deviceId:string;role:string};
export type Command = {scope:string;path:string;body:string};
export interface Journal {read(scope:string):Promise<Command|null>;reserve(c:Command):Promise<void>;clear(c:Command):Promise<void>}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const paths:Record<string,readonly string[]>={CASH:['shared/accept','shared/add','shared/settle','shifts/open','shifts/close'],WAIT:['waiter/requests','kitchen/transition'],KIT:['kitchen/transition'],SUP:['shared/void']};
export function scopeKey(base:string,s:Scope){if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base)||![s.tenantId,s.outletId,s.userId,s.deviceId].every(x=>uuid.test(x))||!Object.hasOwn(paths,s.role))throw Error('UNIFIED_SCOPE_INVALID');return JSON.stringify([base,s.tenantId,s.outletId,s.userId,s.deviceId,s.role]);}
export function makeCommand(base:string,s:Scope,path:string,body:Record<string,unknown>,id:string):Command {if(!Object.hasOwn(paths,s.role)||!paths[s.role]?.includes(path)||!uuid.test(id)||Object.hasOwn(body,'commandId')||Object.hasOwn(body,'id'))throw Error('UNIFIED_COMMAND_INVALID');return {scope:scopeKey(base,s),path,body:JSON.stringify({...body,[path==='waiter/requests'?'id':'commandId']:id})};}
export function validateCommand(c:Command,base:string,s:Scope){if(c.scope!==scopeKey(base,s)||!paths[s.role]?.includes(c.path))throw Error('UNIFIED_COMMAND_SCOPE');const body=JSON.parse(c.body);if(!body||typeof body!=='object'||!uuid.test(body[c.path==='waiter/requests'?'id':'commandId']))throw Error('UNIFIED_COMMAND_INVALID');}
export class HttpFailure extends Error {readonly status:number;readonly code:string;constructor(status:number,code:string){super(code);this.status=status;this.code=code;}}
export async function checkUnified(base:string,transport:JsonTransport=fetch){if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base))throw Error('UNIFIED_LOOPBACK_REQUIRED');const r=await transport(base+'/api/v1/health',{redirect:'error'});const d=await r.json();if(!r.ok||d.service!=='tavora-unified-lab'||d.mode!=='SYNTHETIC_SQLITE_ONLY'||d.payment!=='CASH_ONLY')throw Error('WRONG_UNIFIED_RUNTIME');}
export async function sendCommand(c:Command,base:string,s:Scope,token:string,transport:JsonTransport=fetch):Promise<unknown>{validateCommand(c,base,s);const [mod,action]=c.path.split('/');const r=await transport(`${base}/api/v1/${mod}/${s.tenantId}/${action}`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:c.body,redirect:'error'});const d=await r.json();if(!r.ok)throw new HttpFailure(r.status,typeof d.code==='string'?d.code:'REQUEST_FAILED');if(!d||typeof d!=='object'||Array.isArray(d))throw Error('UNEXPECTED_RESPONSE');const p=JSON.parse(c.body);const valid=({
 'waiter/requests':()=>d.id===p.id&&d.tableId===p.tableId,
 'shared/accept':()=>d.requestId===p.requestId&&uuid.test(d.id)&&d.status==='OPEN'&&d.version===1,
 'shared/void':()=>d.id===p.orderId&&d.status==='VOID'&&d.version===p.version+1&&d.reason===p.reason.trim(),
 'shared/add':()=>d.id===p.orderId&&d.status==='OPEN'&&d.version===p.version+1,
 'shared/settle':()=>d.orderId===p.orderId&&d.status==='PAID'&&d.version===p.version+1&&Number.isSafeInteger(d.amount)&&d.amount>=0&&d.received===p.received&&d.change===p.received-d.amount&&d.change>=0&&(!Object.hasOwn(p,'expectedTotal')||d.amount===p.expectedTotal)&&(!Object.hasOwn(p,'memberId')||d.loyalty?.memberId===p.memberId)&&(!Object.hasOwn(p,'voucherCode')||d.voucher?.code===p.voucherCode),
 'kitchen/transition':()=>d.id===p.ticketId&&d.status===p.status&&d.version===p.version+1,
 'shifts/open':()=>d.id===p.commandId&&d.status==='OPEN'&&d.opening===p.opening,
 'shifts/close':()=>d.id===p.shiftId&&['REVIEW','CLOSED'].includes(d.status)&&d.version===p.version+1&&d.closing?.counted===p.counted
 } as Record<string,()=>boolean>)[c.path]?.();if(!valid)throw Error('UNEXPECTED_RESPONSE');return d;}
// A pending record is never discarded based on an ambiguous error, even a later 4xx.
export async function execute(j:Journal,c:Command,base:string,s:Scope,token:string,transport:JsonTransport=fetch,stillCurrent:()=>boolean=()=>true){validateCommand(c,base,s);await j.reserve(c);const stored=await j.read(c.scope);if(!stored||stored.path!==c.path||stored.body!==c.body)throw Error('PENDING_COMMAND_EXISTS');if(!stillCurrent())throw Error('SESSION_CHANGED');const result=await sendCommand(stored,base,s,token,transport);if(!stillCurrent())throw Error('SESSION_CHANGED');await j.clear(stored);return result;}
export type RecoveryState='UNKNOWN'|'REVIEW'|'COMMITTED_REPLAY_REQUIRED'|'FENCED';
export function commandRef(c:Command){const p=JSON.parse(c.body);const id=p[c.path==='waiter/requests'?'id':'commandId'];if(!uuid.test(id))throw Error('UNIFIED_COMMAND_INVALID');return {path:c.path,id:id as string};}
// Absence is NOT a negative acknowledgement. Only an immutable server fence can retire an uncommitted ID.
export async function inspectRecovery(j:Journal,c:Command,base:string,s:Scope,token:string,op:'status'|'request',reason?:string,transport:JsonTransport=fetch,stillCurrent:()=>boolean=()=>true):Promise<RecoveryState>{validateCommand(c,base,s);const stored=await j.read(c.scope);if(!stored||stored.path!==c.path||stored.body!==c.body||!stillCurrent())throw Error('PENDING_COMMAND_CHANGED');const ref=commandRef(c);const r=await transport(`${base}/api/v1/recovery/${s.tenantId}/${op}`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({...ref,...(op==='request'?{reason}: {})}),redirect:'error'});const d=await r.json();if(!r.ok)throw new HttpFailure(r.status,typeof d.code==='string'?d.code:'REQUEST_FAILED');if(!d||d.path!==ref.path||d.id!==ref.id||d.tenantId!==s.tenantId||d.outletId!==s.outletId||d.userId!==s.userId||d.deviceId!==s.deviceId||d.role!==s.role||!['UNKNOWN','REVIEW','COMMITTED_REPLAY_REQUIRED','FENCED'].includes(d.state))throw Error('UNEXPECTED_RECOVERY_RESPONSE');if(!stillCurrent())throw Error('SESSION_CHANGED');if(d.state==='FENCED'&&op==='status')await j.clear(c);return d.state;}

// Bind recovery controls to the exact record the user was shown, not a newly queued command.
export function requireDisplayedCommand(actual:Command|null,displayed:Command):Command{
 if(!actual||actual.scope!==displayed.scope||actual.path!==displayed.path||actual.body!==displayed.body)throw Error('PENDING_COMMAND_CHANGED');
 return actual;
}
