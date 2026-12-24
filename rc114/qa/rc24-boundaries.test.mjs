import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {emptyCatalog,validateCatalog,publicCatalog} from '../app/packages/catalog-core/index.js';
import {allocateComponents,refundComponents} from '../app/packages/poc-core/allocation.js';
const root=new URL('../app/',import.meta.url);
const source=readFileSync(new URL('apps/owner-lab/app.js',root),'utf8');
// Execute the actual single-expression serializer in isolation, not a copied implementation.
const match=source.match(/^const csvCell=(.+);$/m);
assert.ok(match,'CSV serializer not found; requires review');
const csvCell=runInNewContext('('+match[1]+')',Object.create(null),{timeout:1000});
const decode=s=>{assert.ok(s.startsWith('"')&&s.endsWith('"'));return s.slice(1,-1).replaceAll('""','"');};
test('RC24 CSV formula-like cells receive literal text prefix',()=>{for(const s of ['=1+1','+1','-1','@SUM(A1)','  =1','\tplain','\rplain','\nplain','\u0001=1','\u00a0@SUM(A1)'])assert.equal(decode(csvCell(s)),"'"+s,s);});
test('RC24 CSV preserves quotes commas Unicode and ordinary text',()=>{for(const s of ['Beras, telur','Kopi "susu"','Harga Rp 500','Nasi\nGoreng','é','00123',''])assert.equal(decode(csvCell(s)),s);assert.equal(decode(csvCell(null)),'');});
test('RC24 duplicate supplier identifier rejected and private master excluded',()=>{const c=emptyCatalog();c.suppliers=[{id:'S01',name:'Supplier A',active:true}];assert.equal(validateCatalog(c).suppliers.length,1);assert.deepEqual(publicCatalog(c).suppliers,[]);c.suppliers.push({id:'S01',name:'Supplier B',active:true});assert.throws(()=>validateCatalog(c),e=>e.code==='DUPLICATE_ID'&&e.field==='suppliers.1.id');});
test('RC24 component split and sequential refunds conserve every rupiah',()=>{let cases=0;for(let net=1;net<=15;net++)for(let service=0;service<=5;service++)for(let tax=0;tax<=5;tax++){const c={net,service,tax},total=net+service+tax;for(let a=1;a<total;a++){const parts=allocateComponents(c,[a,total-a]);assert.deepEqual(parts.map(p=>p.total),[a,total-a]);for(const k of ['net','service','tax'])assert.equal(parts[0][k]+parts[1][k],c[k]);for(const p of parts){assert.equal(p.net+p.service+p.tax,p.total);assert.ok(Object.values(p).every(x=>Number.isSafeInteger(x)&&x>=0));}const first=refundComponents(c,{net:0,service:0,tax:0},a),second=refundComponents(c,first,total-a);for(const k of ['net','service','tax'])assert.equal(first[k]+second[k],c[k]);cases++;}}assert.ok(cases>5000);});
test('RC24 monetary allocation rejects mismatches and refund beyond balance',()=>{const c={net:100,service:3,tax:7};for(const p of [[0,110],[10,99],[1.5,108.5],[-1,111],[]])assert.throws(()=>allocateComponents(c,p));assert.throws(()=>refundComponents(c,{net:100,service:3,tax:6},2));assert.throws(()=>refundComponents(c,{net:101,service:0,tax:0},1));});
