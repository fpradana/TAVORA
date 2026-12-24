// Minimal shareable diagnostics: no paths, credentials, database content, addresses, or raw exception text.
import {inspectData} from './beta-preflight.mjs';
import {pathToFileURL} from 'node:url';
export function supportReport(dir){
 const result=inspectData(dir);const [major,minor]=process.versions.node.split('.').map(Number);
 return {format:'TAVORA_SUPPORT_1',release:'EA266',platform:process.platform,architecture:process.arch,node:process.versions.node,nodeSupported:(major===22&&minor>=13)||major===26,dataStatus:result.status,profile:result.status==='READY_EXISTING'?result.profile:null,detail:result.detail,scope:'READ_ONLY_METADATA',integrityVerified:false,deviceAcceptance:'NOT_RUN',production:'NO_GO'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(process.argv.length!==3){console.error('Usage: ea266-support-report.mjs DATA_DIRECTORY');process.exitCode=2;}else{const r=supportReport(process.argv[2]);console.log(JSON.stringify(r,null,2));process.exitCode=r.dataStatus==='BLOCKED'?1:0;}}
