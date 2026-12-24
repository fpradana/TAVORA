// Structural review of a tester's copy. Never certify authenticity or production readiness.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parseCSVRows} from '../packages/catalog-core/index.js';
const header='id,role,scenario,expected,status,actual,severity,browser_os,sanitized_evidence,tester,date';
const templateURL=new URL('../docs/EA206_UAT_MATRIX.csv',import.meta.url);
const parse=text=>{const rows=parseCSVRows(text.replace(/^\uFEFF/,''));if(rows.shift().join(',')!==header)throw Error('UAT_HEADER_INVALID');return rows;};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function reviewUat(text,template=readFileSync(templateURL,'utf8')){
 const expected=parse(template),actual=parse(text);const lookup=new Map(expected.map(r=>[r[0],r]));const seen=new Set();const counts={PASS:0,FAIL:0,BLOCKED:0,NOT_RUN:0},issues=[],openP0=[],unresolved=[];
 for(const r of actual){const id=r[0];if(!lookup.has(id)){issues.push({id:'UNKNOWN',code:'UNEXPECTED_ID'});continue;}if(seen.has(id)){issues.push({id,code:'DUPLICATE_ID'});continue;}seen.add(id);if(r.length!==11||r.slice(0,4).some((v,i)=>v!==lookup.get(id)[i])){issues.push({id,code:'SCENARIO_CHANGED'});continue;}const [, , , ,status,notes,severity,env,evidence,tester,date]=r;if(!Object.hasOwn(counts,status)){issues.push({id,code:'INVALID_STATUS'});continue;}counts[status]++;if(status!=='PASS')unresolved.push(id);if(['FAIL','BLOCKED'].includes(status)&&severity==='P0')openP0.push(id);
 if(status!=='NOT_RUN'&&(!notes.trim()||!env.trim()||!tester.trim()||!validDate(date)))issues.push({id,code:'MISSING_EXECUTION_DETAILS'});
 if(status==='PASS'&&(!evidence.trim()||severity.trim()))issues.push({id,code:'PASS_REQUIRES_EVIDENCE_AND_NO_OPEN_SEVERITY'});
 if(['FAIL','BLOCKED'].includes(status)&&(!['P0','P1','P2'].includes(severity)||!evidence.trim()))issues.push({id,code:'OPEN_RESULT_REQUIRES_SEVERITY_AND_EVIDENCE'});
 }
 for(const id of lookup.keys())if(!seen.has(id))issues.push({id,code:'MISSING_ID'});
 return {status:issues.length?'INVALID':unresolved.length?'INCOMPLETE':'ALL_REPORTED_PASS_REQUIRES_HUMAN_REVIEW',total:expected.length,counts,openP0,unresolved,issues,production:'NO_GO',authenticityVerified:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{if(process.argv.length!==3)throw Error('USAGE');const report=reviewUat(readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='INVALID'?2:report.status==='INCOMPLETE'?1:0;}catch{console.error('UAT REVIEW BLOCKED: invalid CSV or file. No input contents printed.');process.exitCode=2;}}
