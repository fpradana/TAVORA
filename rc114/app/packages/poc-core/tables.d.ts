import type {Engine} from './core.js';
export interface Assignment {id:number;order_id:string;table_id:string;table_name:string;area_name:string;guests:number;catalog_version:number;started:number;ended:number|null;end_reason:string|null}
export interface LocalTable {id:string;name:string;active:boolean;areaId:string;areaName:string;capacity:number;assignment:Assignment|null}
export class LocalTables {constructor(engine:Engine,now?:()=>number);list():Promise<{version:number;tables:LocalTable[];orphaned:Assignment[]}>;assign(input:{commandId:string;orderId:string;tableId:string;guests:number;catalogVersion:number;orderVersion:number;fromTableId?:string|null;assignmentId?:number|null}):Promise<{orderId:string;tableId:string;guests:number;tableName:string}>}
