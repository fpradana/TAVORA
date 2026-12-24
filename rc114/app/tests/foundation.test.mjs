import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {catalog,searchCatalog,toLines,changeQty,parseCash,validId,demoRoute,migrateLocal} from '../packages/domain/src/index.ts';import {calculate,schema} from '../packages/poc-core/core.js';
test('catalog visible by default',()=>assert.equal(searchCatalog('','Semua').length,catalog.length));
test('search case insensitive and category filter',()=>assert.equal(searchCatalog(' CAPPUCCINO ','Kopi').length,1));
test('search empty state',()=>assert.deepEqual(searchCatalog('no match','Semua'),[]));
test('cart add and remove immutable',()=>{const a={};const b=changeQty(a,'nasi',1);assert.deepEqual(a,{});assert.deepEqual(b,{nasi:1});assert.deepEqual(changeQty(b,'nasi',-1),{});});
test('unknown product rejected',()=>assert.throws(()=>changeQty({},'invalid',1),/UNKNOWN_PRODUCT/));
test('qty boundary',()=>assert.throws(()=>changeQty({nasi:10000},'nasi',1),/INVALID_QTY/));
for(const qty of [0,-1,1.5,10001,NaN])test('invalid cart quantity '+qty,()=>assert.throws(()=>toLines({nasi:qty}),/INVALID_CART/));
test('shared engine calculation fixture from cart',()=>assert.equal(calculate(toLines({nasi:2,cap:1,fries:1})).total,140910));
for(const s of ['', ' ', '1.5','-1','1e5','9007199254740992','1000000000001','149999'])test('invalid cash '+JSON.stringify(s),()=>assert.equal(parseCash(s,150000).ok,false));
test('cash exact',()=>assert.deepEqual(parseCash('150000',150000),{ok:true,value:150000}));
test('cash over',()=>assert.deepEqual(parseCash('200000',150000),{ok:true,value:200000}));
test('invalid total rejected',()=>assert.equal(parseCash('200000',NaN).ok,false));
test('route id scalar only',()=>{assert.equal(validId(['abc']),false);assert.equal(validId('abc/def'),false);assert.equal(validId('abc-123'),true);});
test('role routes distinct',()=>assert.equal(new Set(['cashier','waiter','kitchen','owner'].map(demoRoute)).size,4));
function connection(db){return {exec:async s=>db.exec(s),version:async()=>db.prepare('PRAGMA user_version').get().user_version};}
test('sqlite migration creates tables and repeat is safe',async()=>{const db=new DatabaseSync(':memory:');try{const c=connection(db);await migrateLocal(c,schema);assert.equal(await c.version(),1);db.exec("INSERT INTO config VALUES ('x','y')");await migrateLocal(c,schema);assert.equal(db.prepare("SELECT v FROM config WHERE k='x'").get().v,'y');}finally{db.close();}});
test('migration rollback leaves version and schema untouched',async()=>{const db=new DatabaseSync(':memory:');try{const c=connection(db);await assert.rejects(migrateLocal(c,'CREATE TABLE test (x TEXT); INVALID SQL;'));assert.equal(await c.version(),0);assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='test'").get().n,0);}finally{db.close();}});
test('future local schema fails closed',async()=>{const db=new DatabaseSync(':memory:');try{db.exec('PRAGMA user_version=2');const c=connection(db);await assert.rejects(migrateLocal(c,schema),/UNSUPPORTED_SCHEMA_VERSION/);assert.equal(await c.version(),2);}finally{db.close();}});
