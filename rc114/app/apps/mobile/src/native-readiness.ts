// UI-only derivations. All mutations still use the existing guarded workspace.
import type {OfflineStatus} from '@tavora/poc-core/offline-workspace';
export function offlineReadiness(d:Pick<OfflineStatus,'opening'|'closed'|'sealed'|'cash'|'draft'|'heldDrafts'|'orders'|'pending'>,localOnly:boolean){
 const openOrders=d.orders.filter(o=>o.status==='OPEN').length;
 const draftLines=d.draft?.lines.length??0,held=d.heldDrafts.length;
 const live=d.opening!==null&&!d.closed&&!d.sealed;
 const expected=d.opening===null?null:d.opening+d.cash;
 const conflicts=d.pending.filter(p=>p.status==='CONFLICT').length;
 return {openOrders,draftLines,held,live,expected,conflicts,pending:d.pending.length,
 canClose:live&&openOrders===0&&draftLines===0&&held===0,
 canSync:!localOnly&&d.pending.length>0,
 // Local seal may precede server acknowledgement. Do not suppress explicit finalize retry.
 canFinalize:!localOnly&&!!d.closed&&d.pending.length===0,
 stage:d.sealed?'SEALED_LOCAL':d.closed?'CLOSED_LOCAL':live?'OPEN':'NOT_OPEN'};
}
export function shiftVariance(expected:number|null,raw:string):number|null{
 if(expected===null||!Number.isSafeInteger(expected)||expected<0||!/^\d+$/.test(raw))return null;
 const counted=Number(raw);return Number.isSafeInteger(counted)&&counted<=1e12?counted-expected:null;
}
// Lifecycle guard: a late read/action can never overwrite a newer focus generation.
export class RecoveryCycle {
 private generation=0;private active=false;private running=false;
 start(){this.active=true;this.generation++;}
 stop(){this.active=false;this.generation++;}
 begin(){if(!this.active||this.running)return null;this.running=true;return this.generation;}
 current(ticket:number){return this.active&&ticket===this.generation;}
 finish(){this.running=false;}
 get busy(){return this.running;}
 get focused(){return this.active;}
}
