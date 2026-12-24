// Read-only presentation helpers. Do not mutate a cart, ticket, journal or command.
import type {Catalog} from '../../../packages/catalog-core/index.js';
export const matches=(query:string,fields:readonly (string|undefined)[])=>{
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const text=fields.filter(Boolean).join(' ').toLowerCase();
 return terms.every(term=>text.includes(term));
};
export function catalogWorklist(c:Catalog,query:string,category:string,area:string){
 const categories=c.categories.filter(x=>x.active),areas=c.areas.filter(x=>x.active);
 const categoryNames=new Map(categories.map(x=>[x.id,x.name])),areaIds=new Set(areas.map(x=>x.id));
 return {categories,areas,items:c.items.filter(i=>i.active&&categoryNames.has(i.categoryId)&&(!category||i.categoryId===category)&&matches(query,[i.name,i.sku,categoryNames.get(i.categoryId)])),tables:c.tables.filter(t=>t.active&&areaIds.has(t.areaId)&&(!area||t.areaId===area))};
}
type TicketView={station:string;status:string;tableName:string;lines:readonly {name:string;qty:number}[]};
export function kitchenWorklist<T extends TicketView>(tickets:readonly T[],service:boolean,station:string,status:string,query:string){
 const base=tickets.filter(t=>!service||t.status==='READY');
 return {stations:[...new Set(base.map(t=>t.station))].sort(),queued:base.filter(t=>t.status==='QUEUED').length,preparing:base.filter(t=>t.status==='PREPARING').length,ready:base.filter(t=>t.status==='READY').length,visible:base.filter(t=>(!station||t.station===station)&&(!status||t.status===status)&&matches(query,[t.tableName,t.station,...t.lines.map(l=>l.name)]))};
}
type Pending={seq:number;id:string;status:string};
export function queueDiagnostics<T extends Pending>(events:readonly T[],filter:string){
 let conflicts=0,first:number|null=null;
 for(const e of events){if(e.status==='CONFLICT')conflicts++;if(first===null||e.seq<first)first=e.seq;}
 const visible=filter==='CONFLICT'?events.filter(x=>x.status==='CONFLICT'):filter==='OTHER'?events.filter(x=>x.status!=='CONFLICT'):[...events];
 return {total:events.length,conflicts,other:events.length-conflicts,visible,first};
}
export function reportTarget<T extends Pending>(events:readonly T[],raw:string):T|null{
 if(!/^[1-9]\d*$/.test(raw)||!Number.isSafeInteger(Number(raw)))return null;
 const seq=Number(raw);let found:T|null=null;
 for(const e of events){if(e.seq!==seq)continue;if(found)return null;found=e;}
 return found;
}
