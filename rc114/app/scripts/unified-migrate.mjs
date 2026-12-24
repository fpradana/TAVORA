import {migrateV9} from '../apps/unified-lab/migration.mjs';
const [source,dest,...extra]=process.argv.slice(2);try{if(!source||!dest||extra.length)throw Error('Usage: VERIFIED_V9_SNAPSHOT NEW_DESTINATION');console.log(JSON.stringify(migrateV9(source,dest)));}catch(e){console.error('Migration failed:',e.message);process.exitCode=1;}
