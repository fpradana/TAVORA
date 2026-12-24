// Shared strict-handover shifts only. Evidence is a reference, not an uploaded document.
import {AuthError} from '../../packages/auth-core/index.js';
const rule=(ok,code,status=409)=>{if(!ok)throw new AuthError(code,status)};
const scope=s=>[s.tenantId,s.outletId];
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x);
const money=x=>Number.isSafeInteger(x)&&x>0&&x<=1e12;
export const evidenceValid=x=>typeof x==='string'&&/^[A-Za-z0-9_./-]{3,64}$/.test(x);
export async function drawerExpenseShift(q,s,shiftId){
 rule(id(shiftId),'INVALID_DRAWER_EXPENSE',400);
 rule(await q.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lab_handover_enabled'")&&await q.get('SELECT 1 FROM lab_handover_enabled WHERE tenant_id=? AND outlet_id=?',...scope(s)),'SHIFT_HANDOVER_REQUIRED');
 const r=await q.get('SELECT * FROM lab_shifts WHERE tenant_id=? AND outlet_id=? AND id=?',...scope(s),shiftId);rule(r,'SHIFT_NOT_FOUND',404);rule(r.status==='OPEN','SHIFT_CONFLICT');return r;
}
async function enabled(q){return !!await q.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lab_finance_expenses'")}
// Validate stored fields against original immutable request command, including source and evidence.
export async function verifyDrawerExpense(q,s,r,b){
 const c=await q.get('SELECT actor,body,result FROM lab_finance_commands WHERE tenant_id=? AND outlet_id=? AND id=?',...scope(s),r.id);rule(c,'DRAWER_EXPENSE_INCONSISTENT');const x=JSON.parse(c.body),v=JSON.parse(c.result);
 rule(x.op==='expense'&&x.input.commandId===r.id&&x.input.payoutSource==='DRAWER'&&id(b.shiftId)&&money(b.amount)&&evidenceValid(b.evidenceRef)&&x.input.shiftId===b.shiftId&&x.input.amount===b.amount&&x.input.category===b.category&&x.input.reason.trim()===b.reason&&x.input.evidenceRef===b.evidenceRef&&c.actor===b.maker&&v.id===r.id&&v.payoutSource==='DRAWER'&&v.shiftId===b.shiftId&&v.amount===b.amount,'DRAWER_EXPENSE_INCONSISTENT');
}
export async function drawerExpenseTotal(q,s,shiftId=null){if(!await enabled(q))return 0n;const rows=await q.all(`SELECT id,body FROM lab_finance_expenses WHERE tenant_id=? AND outlet_id=? AND status='PAID' AND json_extract(body,'$.payoutSource')='DRAWER'${shiftId===null?'':" AND json_extract(body,'$.shiftId')=?"}`,...scope(s),...(shiftId===null?[]:[shiftId]));let total=0n;for(const r of rows){const b=JSON.parse(r.body);await verifyDrawerExpense(q,s,r,b);const j=await q.get("SELECT lines FROM lab_finance_journal WHERE tenant_id=? AND outlet_id=? AND id=? AND kind='DRAWER_EXPENSE' AND ref=?",...scope(s),'DRAWER_EXPENSE:'+r.id,r.id);rule(j,'DRAWER_EXPENSE_INCONSISTENT');const lines=JSON.parse(j.lines);rule(lines.length===2&&lines.some(l=>l.account==='OPERATING_EXPENSE'&&l.debit===b.amount&&l.credit===0)&&lines.some(l=>l.account==='DRAWER'&&l.credit===b.amount&&l.debit===0),'DRAWER_EXPENSE_INCONSISTENT');total+=BigInt(b.amount);}return total;}
export async function requireNoPendingDrawerExpense(q,s,shiftId){if(!await enabled(q))return;rule(!await q.get("SELECT 1 FROM lab_finance_expenses WHERE tenant_id=? AND outlet_id=? AND status='PENDING' AND json_extract(body,'$.payoutSource')='DRAWER' AND json_extract(body,'$.shiftId')=?",...scope(s),shiftId),'DRAWER_EXPENSE_PENDING');}
