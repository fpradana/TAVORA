export interface Line {name:string;qty:number;price:number;modifier?:number;catalogVersion?:number;itemId?:string;variantId?:string|null;optionIds?:string[]}
export interface Totals {subtotal:number;discount:number;net:number;service:number;tax:number;total:number}
export interface Order {id:string;owner:string;kind:'LOCAL'|'SHARED';version:number;status:'OPEN'|'PAID';snapshot:string;total:number}
export interface Payment {orderId:string;paymentId:string;total:number;received:number;change:number;version:number}
export interface Stats {orders:number;paid:number;cash:number;pending:number;conflicts:number;cloudSales:number;cloudCash:number}
export interface Event {seq:number;id:string;body:string;hash:string;status:'PENDING'|'ACKED'|'CONFLICT'}
export interface Ack {status:'ACKED'|'DUPLICATE'|'CONFLICT'|'GAP';id:string;seq:number;code?:string}
export type Bind=string|number|null;
export interface Tx {run(sql:string,...p:Bind[]):Promise<unknown>;get<T=unknown>(sql:string,...p:Bind[]):Promise<T|null|undefined>;all<T=unknown>(sql:string,...p:Bind[]):Promise<T[]>}
export interface DB {init(sql:string):Promise<void>;tx<T>(fn:(t:Tx)=>Promise<T>):Promise<T>}
export class DomainError extends Error {code:string}
export const MAX:number; export const schema:string; export const fixture:Line[];
export function calculate(lines:Line[],discount?:number,serviceBps?:number,taxBps?:number):Totals;
export class Engine {constructor(db:DB,opts:{stream:string;mode?:'LOCAL'|'HUB'|'CLOUD';hash:(s:string)=>Promise<string>;id:()=>string;allowedStreams?:string[]});db:DB;stream:string;init():Promise<void>;create(args:{orderId:string;kind?:'LOCAL'|'SHARED';lines?:Line[];discount?:number;serviceBps?:number;taxBps?:number}):Promise<Partial<Order>&{id:string;total:number;version:number;status:'OPEN'|'PAID'}>;pay(args:{orderId:string;commandId:string;version?:number;received:number},hook?:(t:Tx,order:Order,result:Payment)=>Promise<void>):Promise<Payment>;stats():Promise<Stats>;pending():Promise<Event[]>;sync(send:(e:Event)=>Promise<Ack>):Promise<number>;accept(e:Event):Promise<Ack>}
