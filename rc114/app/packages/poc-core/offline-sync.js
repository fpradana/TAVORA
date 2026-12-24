import {signedEvent} from './offline-lane.js';
export const retryDelay=n=>Math.min(300000,1000*2**Math.min(18,Math.max(0,n-1)));
const schema=`CREATE TABLE IF NOT EXISTS sync_retry(seq INTEGER PRIMARY KEY REFERENCES outbox(seq),attempts INTEGER NOT NULL,next_ms INTEGER NOT NULL,error TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sync_mirror(seq INTEGER PRIMARY KEY,id TEXT NOT NULL UNIQUE,hash TEXT NOT NULL,body TEXT NOT NULL);`;
const same=(a,b)=>!!a&&a.seq===b.seq&&a.id===b.id&&a.hash===b.hash&&a.body===b.body;
const good=a=>a.status==='ACKED'||a.status==='DUPLICATE';
const result=(status,acked=0)=>({acked,status});
export class SyncClient {
 constructor(engine,crypto,transport,{now=Date.now}={}){this.engine=engine;this.crypto=crypto;this.transport=transport;this.now=now;this.running=null;}
 async init(){await this.engine.db.init(schema);}
 run(limit=50){if(this.running)return this.running;this.running=this.flush(limit).finally(()=>{this.running=null;});return this.running;}
 async flush(limit){
  if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error('INVALID_LIMIT');
  const db=this.engine.db;
  const rows=await db.tx(q=>q.all("SELECT o.*,r.attempts,r.next_ms FROM outbox o LEFT JOIN sync_retry r ON r.seq=o.seq WHERE o.status!='ACKED' ORDER BY o.seq LIMIT ?",limit));
  if(!rows.length)return result('IDLE');const first=rows[0];if(first.status==='CONFLICT')return result('CONFLICT');
  const now=this.now();if((first.next_ms??0)>now)return result('BACKOFF');
  // A later event with its own retry deadline must not be sent early.
  const stop=rows.findIndex(e=>e.status==='CONFLICT'||(e.next_ms??0)>now);
  const batch=rows.slice(0,stop<0?rows.length:stop);
  try{
   // Do not sign locally corrupted content. Leave the original evidence intact.
   for(const e of batch)if(await this.crypto.hash(e.body)!==e.hash)return result('LOCAL_INTEGRITY_ERROR');
   const response=await this.transport.push(await Promise.all(batch.map(e=>signedEvent(e,this.crypto.sign))));
   const results=response?.results;if(!Array.isArray(results)||!results.length||results.length>batch.length)throw Error('INVALID_ACK');
   let terminal=false;for(let i=0;i<results.length;i++){const a=results[i],e=batch[i];if(terminal||a?.id!==e.id||a.seq!==e.seq||a.hash!==e.hash||!['ACKED','DUPLICATE','CONFLICT','GAP'].includes(a.status))throw Error('INVALID_ACK');terminal=!good(a);}
   if(!terminal&&results.length!==batch.length)throw Error('INVALID_ACK');
   return await db.tx(async q=>{
    // Revalidate the whole response against the current database in one transaction.
    // Another connection may have completed or quarantined the event during I/O.
    const current=[];
    for(let i=0;i<results.length;i++){
     const e=batch[i],a=results[i],row=await q.get('SELECT * FROM outbox WHERE seq=?',e.seq);
     if(!same(row,e))return result('REFRESH_REQUIRED');
     if(row.status==='CONFLICT')return result('CONFLICT');
     if(row.status==='ACKED'&&!good(a))return result('REFRESH_REQUIRED');
     if(!['PENDING','ACKED'].includes(row.status))return result('REFRESH_REQUIRED');
     current.push(row);
    }
    let acked=0;
    for(let i=0;i<results.length;i++){
     const a=results[i];if(current[i].status==='ACKED')continue;
     if(good(a)){
      await q.run("UPDATE outbox SET status='ACKED' WHERE seq=? AND id=? AND hash=? AND status='PENDING'",a.seq,a.id,a.hash);
      await q.run('DELETE FROM sync_retry WHERE seq=?',a.seq);acked++;
     }else{
      await q.run("UPDATE outbox SET status='CONFLICT' WHERE seq=? AND id=? AND hash=? AND status='PENDING'",a.seq,a.id,a.hash);
      await q.run('INSERT INTO sync_retry VALUES(?,?,?,?) ON CONFLICT(seq) DO UPDATE SET attempts=excluded.attempts,next_ms=excluded.next_ms,error=excluded.error',a.seq,0,0,a.status+':'+(a.code??'UNSPECIFIED'));
      return result(a.status,acked);
     }
    }
    return result(acked?'OK':'REFRESH_REQUIRED',acked);
   });
  }catch(e){
   const status=e?.status===401||e?.status===403?'AUTH_REQUIRED':'RETRY_REQUIRED';
   return db.tx(async q=>{
    const row=await q.get('SELECT o.*,r.attempts,r.next_ms FROM outbox o LEFT JOIN sync_retry r ON r.seq=o.seq WHERE o.seq=?',first.seq);
    if(!same(row,first)||row.status==='ACKED')return result(status==='AUTH_REQUIRED'?status:'REFRESH_REQUIRED');
    if(row.status==='CONFLICT')return result('CONFLICT');
    if(row.status!=='PENDING')return result('REFRESH_REQUIRED');
    const attempts=(row.attempts??0)+1;
    const error=status;
    await q.run('INSERT INTO sync_retry VALUES(?,?,?,?) ON CONFLICT(seq) DO UPDATE SET attempts=excluded.attempts,next_ms=excluded.next_ms,error=excluded.error',first.seq,attempts,Math.max(row.next_ms??0,this.now()+retryDelay(attempts)),error);
    return result(status);
   });
  }
 }
 async pull(limit=50){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('INVALID_CURSOR');
  const db=this.engine.db;const after=await db.tx(async q=>(await q.get('SELECT COALESCE(MAX(seq),0) n FROM sync_mirror')).n);
  const page=await this.transport.pull(after,limit);
  if(!Array.isArray(page?.events)||page.events.length>limit||page.cursor!==(page.events.at(-1)?.seq??after))throw Error('INVALID_PULL');
  return db.tx(async q=>{
   let seq=after,inserted=0;
   for(const e of page.events){
    if(e?.seq!==++seq||typeof e.body!=='string'||await this.crypto.hash(e.body)!==e.hash)throw Error('INVALID_PULL');
    const local=await q.get('SELECT seq,id,hash,body FROM outbox WHERE seq=?',e.seq);if(!same(local,e))throw Error('PULL_CONFLICT');
    const existing=await q.get('SELECT seq,id,hash,body FROM sync_mirror WHERE seq=?',e.seq);
    if(existing){if(!same(existing,e))throw Error('PULL_CONFLICT');continue;}
    await q.run('INSERT INTO sync_mirror VALUES(?,?,?,?)',e.seq,e.id,e.hash,e.body);inserted++;
   }
   return inserted;
  });
 }
}
