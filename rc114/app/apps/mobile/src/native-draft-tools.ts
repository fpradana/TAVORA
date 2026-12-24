// Presentation helpers: existing catalog quote and durable draft operations remain authoritative.
import type {Catalog} from '../../../packages/catalog-core/index.js';
import {selection,type Selection} from './unified-commerce.ts';
import {matches} from './native-worklists.ts';
export function modifierProgress(c:Catalog,itemId:string,groupId:string,options:readonly string[]){
 const item=c.items.find(i=>i.id===itemId&&i.active),group=c.groups.find(g=>g.id===groupId&&g.active);
 if(!item||!group||!item.groupIds.includes(groupId))return null;
 const ids=new Set(c.options.filter(o=>o.active&&o.groupId===groupId).map(o=>o.id));
 const count=new Set(options.filter(id=>ids.has(id))).size;
 return {count,min:group.min,max:group.max,remaining:Math.max(0,group.min-count),full:count>=group.max};
}
export function toggleModifier(c:Catalog,itemId:string,options:readonly string[],id:string):string[]{
 if(options.includes(id))return options.filter(x=>x!==id);
 const option=c.options.find(o=>o.id===id&&o.active),p=option&&modifierProgress(c,itemId,option.groupId,options);
 if(!p||p.full||options.length>=100)return [...options];
 return [...options,id];
}
export function selectionPreview(c:Catalog,s:Selection){
 try{const q=selection(c,s);return {valid:true as const,amount:q.amount,name:q.name};}
 catch(e){return {valid:false as const,message:e instanceof Error?e.message:'Pilihan menu tidak valid.'};}
}
export function holdLabelError(value:string){
 return /[\x00-\x1f\x7f]/.test(value)||value.trim().length<1||value.trim().length>60?'Nama draft wajib, 1–60 karakter tanpa karakter kontrol.':'';
}
export function heldWorklist<T extends {id:string;label:string;lines:readonly {qty:number}[];total:number}>(rows:readonly T[],query:string){
 return {total:rows.length,visible:rows.filter(h=>matches(query,[h.label,h.id]))};
}
