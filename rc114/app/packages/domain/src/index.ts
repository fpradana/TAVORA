// Shared strict boundary helpers. Calculation and persistence remain the original POC engine.
export type Role = 'cashier'|'waiter'|'kitchen'|'owner';
export const demoRoles: readonly Role[] = ['cashier','waiter','kitchen','owner'];
export type Product = {id:string;name:string;category:string;price:number};
export const catalog: readonly Product[] = [
{id:'nasi',name:'Nasi Goreng',category:'Makanan',price:35000},{id:'chicken',name:'Chicken Rice',category:'Makanan',price:42000},{id:'beef',name:'Beef Bowl',category:'Makanan',price:48000},{id:'cap',name:'Cappuccino',category:'Kopi',price:28000},{id:'latte',name:'Café Latte',category:'Kopi',price:30000},{id:'tea',name:'Es Teh',category:'Minuman',price:15000},{id:'fries',name:'French Fries',category:'Camilan',price:24000},{id:'croissant',name:'Croissant',category:'Camilan',price:22000}];
export type Cart = Readonly<Record<string,number>>;
export function changeQty(cart:Cart,id:string,delta:1|-1):Cart {if(!catalog.some(p=>p.id===id))throw Error('UNKNOWN_PRODUCT');const before=cart[id]??0;if(!Number.isInteger(before)||before<0||before>10000)throw Error('INVALID_QTY');const qty=before+delta;if(!Number.isInteger(qty)||qty>10000)throw Error('INVALID_QTY');const next={...cart};if(qty<=0)delete next[id];else next[id]=qty;return next;}
export function toLines(cart:Cart){return Object.entries(cart).map(([id,qty])=>{const p=catalog.find(v=>v.id===id);if(!p||!Number.isInteger(qty)||qty<=0||qty>10000)throw Error('INVALID_CART');return {name:p.name,price:p.price,qty};});}
export function searchCatalog(q:string,category:string){return catalog.filter(p=>(category==='Semua'||p.category===category)&&p.name.toLocaleLowerCase('id-ID').includes(q.trim().toLocaleLowerCase('id-ID')));}
export function parseCash(raw:string,total:number):{ok:true;value:number}|{ok:false;error:string}{if(!Number.isSafeInteger(total)||total<0||total>1e12)return {ok:false,error:'Tagihan tidak valid.'};if(!raw.trim())return {ok:false,error:'Uang diterima wajib diisi.'};if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)>1e12)return {ok:false,error:'Masukkan nominal rupiah bulat yang valid.'};const value=Number(raw);return value<total?{ok:false,error:'Uang diterima kurang '+rupiah(total-value)+'.'}:{ok:true,value};}
export const rupiah=(n:number)=>'Rp'+n.toLocaleString('id-ID');
export const validId=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
export function message(e:unknown){return e instanceof Error?e.message:'Terjadi kesalahan.';}
export function demoRoute(role:Role){switch(role){case 'cashier':return '/pos';case 'waiter':return '/waiter';case 'kitchen':return '/kitchen';case 'owner':return '/owner';}}
export interface MigrationConnection {exec(sql:string):Promise<void>;version():Promise<number>}
// On a private SQLite connection before any app operation. Version 1 uses POC schema.
export async function migrateLocal(db:MigrationConnection,schema:string){await db.exec('BEGIN IMMEDIATE');try{const version=await db.version();if(!Number.isInteger(version)||version<0||version>1)throw Error('UNSUPPORTED_SCHEMA_VERSION');if(version===0){await db.exec(schema);await db.exec('PRAGMA user_version=1');}await db.exec('COMMIT');return 1;}catch(e){await db.exec('ROLLBACK');throw e;}}
