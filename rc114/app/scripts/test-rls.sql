\set ON_ERROR_STOP on
BEGIN;
-- Run as migration administrator on dedicated development DB only; fixture rolls back.
INSERT INTO tenants(tenant_id,name,currency,timezone,status) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','RLS fixture A','IDR','Asia/Jakarta','ACTIVE'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','RLS fixture B','IDR','Asia/Jakarta','ACTIVE');
SET LOCAL ROLE tavora_runtime;
SELECT set_config('app.tenant_id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM tenants) <> 1 THEN RAISE EXCEPTION 'Tenant isolation failure'; END IF;
 IF EXISTS (SELECT 1 FROM tenants WHERE tenant_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2') THEN RAISE EXCEPTION 'Cross tenant read'; END IF;
 UPDATE tenants SET name='MUST NOT UPDATE' WHERE tenant_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
 IF FOUND THEN RAISE EXCEPTION 'Cross tenant update'; END IF;
 BEGIN
 INSERT INTO outlets(tenant_id,id,code,name,timezone,mode,cutoff_minutes,stock_policy,active) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','X','Foreign','Asia/Jakarta','QUICK',0,'WARN',true);
 RAISE EXCEPTION 'Cross tenant insert allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF has_table_privilege(current_user,'auth_audit','UPDATE') OR has_table_privilege(current_user,'auth_audit','DELETE') OR has_table_privilege(current_user,'auth_audit','TRUNCATE') THEN RAISE EXCEPTION 'Audit mutation rights'; END IF;
END $$;
SELECT set_config('app.tenant_id','',true);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM tenants) THEN RAISE EXCEPTION 'Missing scope should deny'; END IF; END $$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM sync_sales) OR EXISTS(SELECT 1 FROM sync_streams) THEN RAISE EXCEPTION 'Missing scope should deny sync'; END IF;
 IF has_table_privilege(current_user,'sync_sales','UPDATE') OR has_table_privilege(current_user,'sync_sales','DELETE') OR has_table_privilege(current_user,'sync_sales','TRUNCATE') THEN RAISE EXCEPTION 'Sync ledger mutation rights'; END IF;
END $$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM catalog_versions) THEN RAISE EXCEPTION 'Missing scope should deny catalog'; END IF;
 IF has_table_privilege(current_user,'catalog_versions','UPDATE') OR has_table_privilege(current_user,'catalog_versions','DELETE') OR has_table_privilege(current_user,'catalog_versions','TRUNCATE') THEN RAISE EXCEPTION 'Catalog history mutation rights'; END IF;
END $$;
ROLLBACK;
\echo RLS smoke checks passed; fixtures rolled back.
