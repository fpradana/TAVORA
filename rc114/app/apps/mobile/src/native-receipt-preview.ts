import {receiptDetail,receiptText,type ReceiptDetail} from './unified-receipt.ts';
// Character-count preview only. Physical printer font metrics, encoding and margins vary.
export function receiptPreview(receipt:ReceiptDetail,paper:58|80){
 const r=receiptDetail(receipt,receipt.orderId),columns=paper===80?48:32;
 const text=receiptText(r);
 const lines=text.split('\n').flatMap(line=>{const chars=Array.from(line),parts:string[]=[];for(let i=0;i<chars.length;i+=columns)parts.push(chars.slice(i,i+columns).join(''));return parts.length?parts:[''];});
 return {columns,text:lines.join('\n')};
}
