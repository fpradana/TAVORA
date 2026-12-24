import {authDb} from './auth-db';
// Same non-superuser connection as application operations. No migration credential in runtime.
export async function verifyRuntime(){
 return authDb.tx('00000000-0000-0000-0000-000000000000',async q=>{
  for(const table of ['tenants','outlets','devices','auth_users','auth_memberships','auth_device_keys','auth_sessions','auth_audit','sync_streams','sync_sales','catalog_versions']) await q.all(`SELECT 1 FROM ${table} LIMIT 1`);
  return {status:'ready',database:'connected',schema:'identity+sync+catalog',mode:'development-only'};
 });
}
