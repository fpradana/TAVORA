import type {Engine,Line,Order,Payment} from './core.js';
export type OrderType='DINE_IN'|'TAKEAWAY'|'DELIVERY';
export type State='OPEN'|'HELD'|'VOID'|'PAID';
export interface Draft {orderType:OrderType;catalogVersion:number;lines:Line[];serviceBps:number;taxBps:number;catalog?:unknown}
export interface Shift {id:string;opened:number;opening:number;closed:number|null;counted:number|null;expected:number;variance:number|null}
export interface ManagedOrder extends Order {state:State;order_type:OrderType;created:number;shift_id:string}
export class POS {constructor(e:Engine,now?:()=>number);init():Promise<void>;shift():Promise<Shift|null>;openShift(id:string,opening:number):Promise<unknown>;moveCash(id:string,kind:'IN'|'OUT',amount:number,reason:string):Promise<unknown>;closeShift(id:string,counted:number):Promise<Shift>;draft():Promise<{rev:number;data:Draft}|null>;saveDraft(data:Draft,rev:number):Promise<{rev:number;data:Draft}>;submitDraft(id:string,rev:number,hold?:boolean):Promise<{id:string;total:number}>;list():Promise<ManagedOrder[]>;state(id:string):Promise<{state:State;order_type:OrderType;shift_id:string}|null>;changeState(id:string,to:Exclude<State,'PAID'>,reason?:string):Promise<unknown>;pay(input:{orderId:string;commandId:string;version?:number;received:number}):Promise<Payment>}
