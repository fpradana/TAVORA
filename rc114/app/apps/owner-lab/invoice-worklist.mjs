// Read-only presentation projection. No payment, approval or posting authority.
export function invoiceWorklist(input){
 if(!Array.isArray(input)||input.length>200)throw Error('INVALID_INVOICE_LIST');
 const ids=new Set(),totals={amount:0,paid:0,outstanding:0,unpaid:0,partial:0,settled:0};
 const rows=input.map(row=>{
  if(!row||typeof row.id!=='string'||!row.id||ids.has(row.id)||typeof row.receipt_id!=='string'||!row.receipt_id||typeof row.supplier_id!=='string'||!row.supplier_id||typeof row.invoice_no!=='string'||!row.invoice_no||![row.amount,row.paid,row.outstanding].every(Number.isSafeInteger)||row.amount<=0||row.paid<0||row.paid>row.amount||row.outstanding!==row.amount-row.paid)throw Error('INVALID_INVOICE_LIST');
  ids.add(row.id);const status=row.outstanding===0?'INVOICE_SETTLED':row.paid===0?'INVOICE_UNPAID':'INVOICE_PART_PAID';
  for(const key of ['amount','paid','outstanding']){totals[key]+=row[key];if(!Number.isSafeInteger(totals[key]))throw Error('INVALID_INVOICE_LIST');}
  totals[status==='INVOICE_SETTLED'?'settled':status==='INVOICE_UNPAID'?'unpaid':'partial']++;
  return {...row,status};
 });return {rows,totals};
}
export function receiptCandidates(movements,invoices){
 if(!Array.isArray(movements)||!Array.isArray(invoices))throw Error('INVALID_INVOICE_LIST');
 const already=new Set(invoices.map(x=>x.receipt_id));
 return [...new Set(movements.filter(x=>x.kind==='RECEIVE'&&typeof x.ref==='string'&&x.ref&&!already.has(x.ref)).map(x=>x.ref))];
}
