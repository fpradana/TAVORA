// EA130: limited cash, inventory and supplier AP cutover, never a generic journal import.
import {AuthError} from '../../packages/auth-core/index.js';
import {openingEligible,validateOpening,applyOpening} from '../integration-lab/inventory.mjs';
import {postOpeningCash,postOpeningPayables,postOpeningBank} from '../integration-lab/finance.mjs';
import {bankState} from '../integration-lab/bank.mjs';
const rule=(ok,code,status=400)=>{if(!ok)throw new AuthError(code,status)};
const scope=s=>[s.tenantId,s.outletId];
const amt=v=>{rule(/^\d{1,13}$/.test(v)&&Number(v)<=1e12,'INVALID_CUTOVER_AMOUNT');return Number(v)};
function rows(csv,header,max){rule(typeof csv==='string'&&csv.length<=16000,'INVALID_CUTOVER_CSV');const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/);rule(lines.shift()===header&&lines.length<=max,'INVALID_CUTOVER_CSV');return lines.map(l=>l.split(',').map(x=>x.trim()));}
export async function previewCutover(q,s,b){
 rule(await openingEligible(q,s),'OPENING_NOT_PRISTINE',409);
 rule(typeof b.sourceRef==='string'&&b.sourceRef.trim().length>=3&&b.sourceRef.trim().length<=120&&!/[\x00-\x1f\x7f<>]/.test(b.sourceRef),'INVALID_SOURCE_REF');
 const accounts=new Map();for(const row of rows(b.trialCSV,'account,debit,credit',5)){rule(row.length===3&&['CASH','BANK','INVENTORY','CAPITAL','AP'].includes(row[0])&&!accounts.has(row[0]),'UNSUPPORTED_CUTOVER_ACCOUNT');const [a,d,c]=row;const debit=amt(d),credit=amt(c);rule(['CAPITAL','AP'].includes(a)?debit===0:credit===0,'INVALID_CUTOVER_SIDE');accounts.set(a,{debit,credit});}
 const cash=accounts.get('CASH')?.debit??0,inventory=accounts.get('INVENTORY')?.debit??0,capital=accounts.get('CAPITAL')?.credit??0;
 const payable=accounts.get('AP')?.credit??0;
 const bank=accounts.get('BANK')?.debit??0;
 rule(cash+inventory+bank>0&&cash+inventory+bank===capital+payable,'UNBALANCED_CUTOVER');
 const bankCSV=b.bankCSV===undefined?'accountId,amount':b.bankCSV;
 const bankBook=await bankState(q,s);rule(bankBook.total===0n&&bankBook.requests.length===0,'OPENING_BANK_NOT_PRISTINE',409);
 const bankItems=[],seenBanks=new Set();let bankSum=0;
 for(const row of rows(bankCSV,'accountId,amount',50)){rule(row.length===2,'INVALID_CUTOVER_CSV');const [accountId,value]=row,amount=amt(value),a=bankBook.accounts.find(x=>x.id===accountId);rule(a&&amount>0&&!seenBanks.has(accountId),'INVALID_OPENING_BANK');seenBanks.add(accountId);bankSum+=amount;bankItems.push({accountId,name:a.name,last4:a.last4,amount});}
 rule(bankSum===bank,'CUTOVER_BANK_MISMATCH');
 const payableCSV=b.payableCSV===undefined?'supplierId,invoiceNo,amount':b.payableCSV;
 const refs=new Set();let sum=0;const payables=[];
 const catalog=await q.get('SELECT body FROM catalog_versions WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1',...scope(s));
 const suppliers=catalog?JSON.parse(catalog.body).suppliers:[];
 for(const row of rows(payableCSV,'supplierId,invoiceNo,amount',100)){rule(row.length===3,'INVALID_CUTOVER_CSV');const [supplierId,rawNo,value]=row;const invoiceNo=rawNo.toUpperCase(),amount=amt(value);const supplier=suppliers.find(x=>x.id===supplierId&&x.active);rule(supplier&&/^[A-Z0-9_/-]{1,64}$/.test(invoiceNo)&&amount>0,'INVALID_OPENING_PAYABLE');const key=JSON.stringify([supplierId,invoiceNo]);rule(!refs.has(key),'DUPLICATE_OPENING_PAYABLE');refs.add(key);sum+=amount;payables.push({supplierId,supplierName:supplier.name,invoiceNo,amount});}
 rule(sum===payable,'CUTOVER_AP_MISMATCH');
 const lines=rows(b.stockCSV,'ingredientId,qty,value',100).map(r=>{rule(r.length===3,'INVALID_CUTOVER_CSV');return {ingredientId:r[0],qty:amt(r[1]),value:amt(r[2])}});
 const stock=lines.length?await validateOpening(q,s,lines):{items:[],total:0};rule(stock.total===inventory,'CUTOVER_STOCK_MISMATCH');
 return {cash,inventory,capital,payable,payables,payableCSV,bank,bankItems,bankCSV,difference:0,lines,items:stock.items,sourceRef:b.sourceRef.trim(),trialCSV:b.trialCSV,stockCSV:b.stockCSV};
}
export async function applyCutover(q,s,b,ref,now){const p=await previewCutover(q,s,b);if(p.lines.length)await applyOpening(q,s,p.lines,ref,now);if(p.cash)await postOpeningCash(q,s,ref,p.cash,now);if(p.bank)await postOpeningBank(q,s,ref,p.bankItems,now);if(p.payable)await postOpeningPayables(q,s,ref,p.payables,now);return p;}
export async function readCutover(q,s){const eligible=await openingEligible(q,s);const drafts=await q.all("SELECT actor,result FROM lab_admin_commands WHERE tenant_id=? AND outlet_id=? AND json_extract(result,'$.type')='CUTOVER_DRAFT' ORDER BY rowid DESC LIMIT 101",...scope(s));const decisions=await q.all("SELECT result FROM lab_admin_commands WHERE tenant_id=? AND outlet_id=? AND json_extract(result,'$.type') IN ('CUTOVER_POSTED','CUTOVER_REJECTED')",...scope(s));const byId=new Map(decisions.map(r=>{const d=JSON.parse(r.result);return [d.draftId,d.type==='CUTOVER_POSTED'?'POSTED':'REJECTED']}));return {eligible,truncated:drafts.length>100,drafts:drafts.slice(0,100).map(r=>{const d=JSON.parse(r.result);return {...d,own:r.actor===s.userId,status:byId.get(d.id)??(eligible?'PENDING':'BLOCKED')}})};}
