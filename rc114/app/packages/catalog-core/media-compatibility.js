// A catalog version remains operationally compatible only across consecutive,
// actual image-only publications. Fail closed for missing history, no-op or
// structural edits, even if a later publication reverts them.
import {stable} from '../poc-core/core.js';
const withoutMedia=c=>({...c,items:c.items.map(({imageKey,...item})=>item)});
async function compatible(q,s,from,to,recipeOnly=false){
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||to<from)return false;
 if(from===to)return true;
 // Bound work on long-lived or corrupt catalog histories.
 if(to-from>128)return false;
 const rows=await q.all('SELECT version,body FROM catalog_versions WHERE tenant_id=? AND outlet_id=? AND version>=? AND version<=? ORDER BY version',s.tenantId,s.outletId,from,to);
 if(rows.length!==to-from+1)return false;
 try{
  let prev=null;
  for(let i=0;i<rows.length;i++){
   if(rows[i].version!==from+i)return false;
   const body=JSON.parse(rows[i].body), structure=stable(recipeOnly?{...withoutMedia(body),tax:null}:withoutMedia(body)), full=stable(body);
   if(prev&&(prev.structure!==structure||prev.full===full))return false;
   prev={structure,full};
  }
  return true;
 }catch{return false;}
}

export const mediaCompatible=(q,s,from,to)=>compatible(q,s,from,to);
// Rates do not change physical ingredient requirements. Order compatibility remains strict.
export const recipeCompatible=(q,s,from,to)=>compatible(q,s,from,to,true);
