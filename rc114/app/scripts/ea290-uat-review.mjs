// Structural review only, using the EA290 matrix rather than the historical EA206 template.
import {readFileSync} from 'node:fs';
import {reviewUat} from './ea206-uat-review.mjs';
try{if(process.argv.length!==3)throw Error('USAGE');const report=reviewUat(readFileSync(process.argv[2],'utf8'),readFileSync(new URL('../docs/EA290_UAT_MATRIX.csv',import.meta.url),'utf8'));console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INVALID'?2:report.status==='INCOMPLETE'?1:0;}catch{console.error('UAT REVIEW BLOCKED: invalid CSV or file. No input contents printed.');process.exitCode=2;}
