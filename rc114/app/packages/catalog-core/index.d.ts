export interface Base {id:string;name:string;active:boolean}
export interface Category extends Base {parentId:string|null}
export interface Item extends Base {sku:string;categoryId:string;price:number;groupIds:string[];imageKey?:string|null}
export interface Variant extends Base {itemId:string;price:number}
export interface Group extends Base {min:number;max:number}
export interface Option extends Base {groupId:string;price:number}
export interface Unit extends Base {symbol:string}
export interface Table extends Base {areaId:string;capacity:number}
export interface Payment extends Base {kind:'CASH'|'ELECTRONIC_MANUAL'}
export interface Catalog {categories:Category[];items:Item[];variants:Variant[];groups:Group[];options:Option[];units:Unit[];suppliers:Base[];customers:Base[];areas:Base[];tables:Table[];payments:Payment[];tax:{serviceBps:number;taxBps:number}}
export interface CatalogVersion {version:number;catalog:Catalog}
export class CatalogError extends Error {code:string;field:string}
export const collections:readonly (Exclude<keyof Catalog,'tax'>)[];
export function emptyCatalog():Catalog;export function validateCatalog(c:unknown):Catalog;export function publicCatalog(c:unknown):Catalog;
export function quote(c:Catalog,s:{itemId:string;qty:number;variantId?:string|null;optionIds?:string[]}):{name:string;qty:number;price:number;modifier:number};
export function parseItemCSV(text:string):Item[];
