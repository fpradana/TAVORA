// Portable draft protocol, backed by the SAME SQLite database as the command journal.
import type {Command} from './unified-core';
import type {Selection} from './unified-commerce';
export type Draft = {tableId:string;guests:string;catalogVersion:number|null;lines:Selection[]};
export type SavedDraft = {revision:string;draft:Draft};
export interface DraftTx {get<T>(sql:string,...params:string[]):Promise<T|null>;run(sql:string,...params:string[]):Promise<{changes:number}>;}
export const draftSchema='CREATE TABLE IF NOT EXISTS waiter_draft(scope TEXT PRIMARY KEY,revision TEXT NOT NULL,body TEXT NOT NULL);';
export const emptyDraft=():Draft=>({tableId:'',guests:'1',catalogVersion:null,lines:[]});
const id=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const rev=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
function invalid():never{throw Error('DRAFT_INVALID');}
export function parseDraft(raw:unknown):Draft{
 if(!raw||typeof raw!=='object')return invalid();const x=raw as Draft;
 if(!(x.tableId===''||id(x.tableId))||typeof x.guests!=='string'||!/^\d{0,3}$/.test(x.guests)||!(x.catalogVersion===null||Number.isSafeInteger(x.catalogVersion)&&x.catalogVersion>=1)||!Array.isArray(x.lines)||x.lines.length>30||x.lines.length>0&&x.catalogVersion===null)return invalid();
 const lines=x.lines.map(l=>{if(!l||!id(l.itemId)||!(l.variantId===null||id(l.variantId))||!Array.isArray(l.optionIds)||l.optionIds.length>100||!l.optionIds.every(id)||new Set(l.optionIds).size!==l.optionIds.length||!Number.isSafeInteger(l.qty)||l.qty<1||l.qty>99)return invalid();return {itemId:l.itemId,variantId:l.variantId,optionIds:[...l.optionIds].sort(),qty:l.qty};});
 if(new Set(lines.map(l=>JSON.stringify([l.itemId,l.variantId,l.optionIds]))).size!==lines.length)return invalid();
 return {tableId:x.tableId,guests:x.guests,catalogVersion:x.catalogVersion,lines};
}
export function draftPayload(d:Draft){const x=parseDraft(d),guests=Number(x.guests);if(!id(x.tableId)||guests<1||guests>100||!x.lines.length||x.catalogVersion===null)return invalid();return {tableId:x.tableId,guests,catalogVersion:x.catalogVersion,lines:x.lines};}
export async function readDraft(tx:DraftTx,scope:string):Promise<SavedDraft|null>{const row=await tx.get<{revision:string;body:string}>('SELECT revision,body FROM waiter_draft WHERE scope=?',scope);if(!row)return null;if(!rev(row.revision)||row.body.length>250000)return invalid();return {revision:row.revision,draft:parseDraft(JSON.parse(row.body))};}
export async function saveDraft(tx:DraftTx,scope:string,expected:string|null,next:string,draft:Draft){const value=parseDraft(draft);if(!rev(next)||expected!==null&&(!rev(expected)||expected===next))return invalid();if(await tx.get('SELECT scope FROM pending WHERE scope=?',scope))throw Error('PENDING_COMMAND_EXISTS');const current=await readDraft(tx,scope);if((current?.revision??null)!==expected)throw Error('DRAFT_CHANGED');const body=JSON.stringify(value);if(expected===null){await tx.run('INSERT INTO waiter_draft(scope,revision,body) VALUES(?,?,?)',scope,next,body);}else{const r=await tx.run('UPDATE waiter_draft SET revision=?,body=? WHERE scope=? AND revision=?',next,body,scope,expected);if(r.changes!==1)throw Error('DRAFT_CHANGED');}return {revision:next,draft:value};}
// MUST execute in an exclusive write transaction. Existing pending commands (including older versions) replay unchanged.
export async function reserveDraftCommand(tx:DraftTx,c:Command,expected?:string){const old=await tx.get<Command>('SELECT scope,path,body FROM pending WHERE scope=?',c.scope);if(old){if(old.path!==c.path||old.body!==c.body)throw Error('PENDING_COMMAND_EXISTS');return;}
 if(c.path==='waiter/requests'){const saved=await readDraft(tx,c.scope);if(!saved||saved.revision!==expected)throw Error('DRAFT_CHANGED');const p=JSON.parse(c.body);const {id:commandId,...payload}=p;if(!rev(commandId)||JSON.stringify(payload)!==JSON.stringify(draftPayload(saved.draft)))throw Error('DRAFT_PAYLOAD_MISMATCH');}
 await tx.run('INSERT INTO pending(scope,path,body) VALUES(?,?,?)',c.scope,c.path,c.body);
 if(c.path==='waiter/requests'){const r=await tx.run('DELETE FROM waiter_draft WHERE scope=? AND revision=?',c.scope,expected!);if(r.changes!==1)throw Error('DRAFT_CHANGED');}
}
