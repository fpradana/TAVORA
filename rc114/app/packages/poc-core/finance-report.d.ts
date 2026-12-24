import type {Engine} from './core.js';
export interface FinancialReport {shiftId:string;opening:number;cashCaptured:number;externalCaptured:number;cashRefunded:number;externalRefunded:number;cashIn:number;cashOut:number;entryCount:number;expected:number;netCollected:number;closed:number|null;counted:number|null;variance:number|null}
export function allocate(amount:number,weights:number[]):number[];
export function financialReport(engine:Engine,shiftId:string):Promise<FinancialReport>;
export function listFinancialShifts(engine:Engine):Promise<{id:string;opened:number;closed:number|null}[]>;
