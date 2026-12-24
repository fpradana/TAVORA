// Structure-only decision aid. Never approves release, verifies evidence, or waives formal baseline.
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {reviewUat} from './ea206-uat-review.mjs';
const matrixURL=new URL('../docs/EA300_PILOT_UAT.csv',import.meta.url);
const excluded=['P11','P12','P13','P16','P43','P51']; // LAN and native only. Browser print P15 remains required; no physical print claim.
export function reviewLocalPilot(text,template=readFileSync(matrixURL,'utf8')){
 const review=reviewUat(text,template),deferred=review.unresolved.filter(id=>excluded.includes(id)),required=review.unresolved.filter(id=>!excluded.includes(id));
 // A reported failure/blocker is never treated as a clean exclusion; review must investigate it.
 const reportedProblems=review.counts.FAIL+review.counts.BLOCKED;
 const status=review.status==='INVALID'?'INVALID':required.length||reportedProblems?'HOLD':'READY_FOR_HUMAN_REVIEW';
 return {scope:'LOCALHOST_SYNTHETIC_WEB_ONLY',status,total:review.total,counts:review.counts,requiredUnresolved:required,excludedScopeUnresolved:deferred,openP0:review.openP0,reportedProblems,issues:review.issues,formalBaseline:'NOT_VERIFIED_BY_THIS_TOOL',authenticityVerified:false,releaseAuthorized:false,production:'NO_GO',excludes:['customer LAN','native APK/iOS','physical printer','real transactions','public deployment']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{
 if(process.argv.length!==4||process.argv[2]!=='--local-web-only')throw Error('USAGE');const file=process.argv[3];if(!statSync(file).isFile()||statSync(file).size>1024*1024)throw Error('INVALID_FILE');
 const r=reviewLocalPilot(readFileSync(file,'utf8'));console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='INVALID'?2:r.status==='HOLD'?1:0;
}catch{console.error('PILOT REVIEW BLOCKED: use --local-web-only <tester-copy.csv>; regular CSV <= 1 MiB required. No input contents printed.');process.exitCode=2;}}
