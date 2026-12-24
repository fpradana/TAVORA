import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {Engine} from './core.js';
export function nodeDb(path){const db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=1000;');let tail=Promise.resolve();const q={run:async(s,...p)=>db.prepare(s).run(...p),get:async(s,...p)=>db.prepare(s).get(...p),all:async(s,...p)=>db.prepare(s).all(...p)};return {init:async s=>db.exec(s),tx(fn){const task=tail.then(async()=>{db.exec('BEGIN IMMEDIATE');try{const r=await fn(q);db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}});tail=task.catch(()=>{});return task;},close:()=>db.close()};}
export const hash=async s=>createHash('sha256').update(s).digest('hex');
export async function make(path,stream,mode='LOCAL',allowedStreams=[]){const db=nodeDb(path);const engine=new Engine(db,{stream,mode,allowedStreams,hash,id:randomUUID});try{await engine.init();return engine;}catch(e){db.close();throw e;}}
