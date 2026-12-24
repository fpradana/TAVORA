import {offlineShiftSchema} from './offline-shift.mjs';
// Copy-only migration from the released unified v8 schema. No live/in-place upgrades.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {verify,restore} from './backup.mjs';
import {allocationSchema} from './offline-allocation.mjs';
const v8Hash='6ca8ceb6ecdfe234be80fc5b17286b9e0b717c050564888c93afc584bdeefb2d';
export const schemaDigest=db=>createHash('sha256').update(JSON.stringify(db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all())).digest('hex');
function assertV8(db){if(db.prepare('SELECT version FROM unified_profile WHERE singleton=1').get()?.version!==8)throw Error('MIGRATION_SOURCE_VERSION_REQUIRED_8');if(schemaDigest(db)!==v8Hash)throw Error('MIGRATION_SCHEMA_MISMATCH');}
export function migrateV8(snapshotDir,destination){
 const source=resolve(snapshotDir),dest=resolve(destination);verify(source);const check=new DatabaseSync(join(source,'control.sqlite'),{readOnly:true});try{assertV8(check);}finally{check.close();}
 // restore exclusively creates destination, verifies bytes and revokes inherited sessions.
 restore(source,dest);try{const db=new DatabaseSync(join(dest,'control.sqlite'));try{db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');try{assertV8(db);db.exec(allocationSchema);db.exec('UPDATE unified_profile SET version=9 WHERE singleton=1 AND version=8');if(db.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('MIGRATION_INTEGRITY_FAILURE');db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}finally{db.close();}return {from:8,to:9,migrated:true,sessionsRevoked:true};}catch(e){rmSync(dest,{recursive:true,force:true});throw e;}
}

const v9Hash='72fe212c299a43cffc1291bf2dca1a49776181e8a13828feba04933be52ed65d';
function assertV9(db){if(db.prepare('SELECT version FROM unified_profile WHERE singleton=1').get()?.version!==9)throw Error('MIGRATION_SOURCE_VERSION_REQUIRED_9');if(schemaDigest(db)!==v9Hash)throw Error('MIGRATION_SCHEMA_MISMATCH');}
export function migrateV9(snapshotDir,destination){const source=resolve(snapshotDir),dest=resolve(destination);verify(source);const check=new DatabaseSync(join(source,'control.sqlite'),{readOnly:true});try{assertV9(check);}finally{check.close();}restore(source,dest);try{const db=new DatabaseSync(join(dest,'control.sqlite'));try{db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');try{assertV9(db);db.exec(offlineShiftSchema);db.exec('UPDATE unified_profile SET version=10 WHERE singleton=1 AND version=9');if(db.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('MIGRATION_INTEGRITY_FAILURE');db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}finally{db.close();}return {from:9,to:10,migrated:true,sessionsRevoked:true};}catch(e){rmSync(dest,{recursive:true,force:true});throw e;}}
