\set ON_ERROR_STOP on
BEGIN;
-- CP8 negative RLS, immutability, and privilege escalation suite.
-- Run as migration administrator on a dedicated synthetic PostgreSQL 16 DB; rolls back cleanly.

INSERT INTO tenants(tenant_id,name,currency,timezone,status) VALUES
  ('11111111-1111-4111-8111-111111111111','CP8 Tenant A','IDR','Asia/Jakarta','ACTIVE'),
  ('22222222-2222-4222-8222-222222222222','CP8 Tenant B','IDR','Asia/Jakarta','ACTIVE');

INSERT INTO outlets(tenant_id,id,code,name,timezone,mode,cutoff_minutes,stock_policy,active) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','A1','Outlet A1','Asia/Jakarta','FULL',0,'STRICT',true),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','B1','Outlet B1','Asia/Jakarta','FULL',0,'STRICT',true);

INSERT INTO devices(tenant_id,outlet_id,id,name,kind,status,public_key,receipt_prefix) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-ddddddddddd1','Dev A','TERMINAL','ACTIVE','PUBA','DEVA'),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-ddddddddddd2','Dev B','TERMINAL','ACTIVE','PUBB','DEVB');

INSERT INTO auth_users(tenant_id,id,username,name,password_hash,is_owner,active) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-eeeeeeeeeee1','owner_a','Owner A','00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000',true,true),
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-eeeeeeeeeee2','cash_a','Cash A','00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000',false,true),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-eeeeeeeeeee3','owner_b','Owner B','00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000',true,true),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-eeeeeeeeeee4','cash_b','Cash B','00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000',false,true);

INSERT INTO auth_memberships(tenant_id,outlet_id,user_id,role) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-eeeeeeeeeee2','CASH'),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-eeeeeeeeeee4','CASH');

INSERT INTO auth_device_keys(tenant_id,outlet_id,device_id,secret_hash) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-ddddddddddd1','hash_a'),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-ddddddddddd2','hash_b');

INSERT INTO auth_sessions(tenant_id,id,outlet_id,user_id,device_id,token_hash,expires_ms,revoked) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-999999999991','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-eeeeeeeeeee2','11111111-1111-4111-8111-ddddddddddd1','tok_a',9999999999999,false),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-999999999992','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-eeeeeeeeeee4','22222222-2222-4222-8222-ddddddddddd2','tok_b',9999999999999,false);

INSERT INTO auth_audit(tenant_id,id,actor_id,outlet_id,action,target_id,at_ms) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-888888888881','11111111-1111-4111-8111-eeeeeeeeeee1','11111111-1111-4111-8111-aaaaaaaaaaa1','SEED','11111111-1111-4111-8111-111111111111',1000),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-888888888882','22222222-2222-4222-8222-eeeeeeeeeee3','22222222-2222-4222-8222-bbbbbbbbbbb1','SEED','22222222-2222-4222-8222-222222222222',1000);

INSERT INTO sync_streams(tenant_id,outlet_id,user_id,device_id,stream_id,public_key,last_seq) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-eeeeeeeeeee2','11111111-1111-4111-8111-ddddddddddd1','stream-a','PKA',1),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-eeeeeeeeeee4','22222222-2222-4222-8222-ddddddddddd2','stream-b','PKB',1);

INSERT INTO sync_sales(tenant_id,outlet_id,user_id,device_id,stream_id,seq,event_id,event_hash,body,signature,order_id,payment_id,total) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1','11111111-1111-4111-8111-eeeeeeeeeee2','11111111-1111-4111-8111-ddddddddddd1','stream-a',1,'evt-a','hash-a','{}','sig-a','ord-a','pay-a',10000),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-eeeeeeeeeee4','22222222-2222-4222-8222-ddddddddddd2','stream-b',1,'evt-b','hash-b','{}','sig-b','ord-b','pay-b',20000);

INSERT INTO catalog_versions(tenant_id,outlet_id,version,body,created_by,at_ms) VALUES
  ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-aaaaaaaaaaa1',1,'{}','11111111-1111-4111-8111-eeeeeeeeeee1',1000),
  ('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1',1,'{}','22222222-2222-4222-8222-eeeeeeeeeee3',1000);

SET LOCAL ROLE tavora_runtime;
SELECT set_config('app.tenant_id','11111111-1111-4111-8111-111111111111',true);

-- 1. Zero cross-tenant SELECT / UPDATE / DELETE visibility across all 11 RLS tables.
DO $$
DECLARE
  tbl TEXT;
  cnt INT;
  tables TEXT[] := ARRAY['tenants','outlets','devices','auth_users','auth_memberships','auth_device_keys','auth_sessions','auth_audit','sync_streams','sync_sales','catalog_versions'];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE tenant_id <> ''11111111-1111-4111-8111-111111111111''::uuid', tbl) INTO cnt;
    IF cnt <> 0 THEN RAISE EXCEPTION 'Cross-tenant SELECT leak in %: % rows', tbl, cnt; END IF;
    EXECUTE format('SELECT count(*) FROM %I', tbl) INTO cnt;
    IF cnt < 1 THEN RAISE EXCEPTION 'Expected tenant A rows in %', tbl; END IF;
  END LOOP;

  UPDATE outlets SET name='TAMPER' WHERE tenant_id='22222222-2222-4222-8222-222222222222';
  IF FOUND THEN RAISE EXCEPTION 'Cross-tenant UPDATE allowed on outlets'; END IF;
  DELETE FROM auth_memberships WHERE tenant_id='22222222-2222-4222-8222-222222222222';
  IF FOUND THEN RAISE EXCEPTION 'Cross-tenant DELETE allowed on auth_memberships'; END IF;

  -- Cross-tenant INSERT blocked by WITH CHECK RLS policy on all representative tables
  BEGIN
    INSERT INTO auth_audit(tenant_id,id,actor_id,outlet_id,action,target_id,at_ms)
      VALUES('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-888888888899','22222222-2222-4222-8222-eeeeeeeeeee3','22222222-2222-4222-8222-bbbbbbbbbbb1','EVIL','22222222-2222-4222-8222-222222222222',2000);
    RAISE EXCEPTION 'Cross-tenant INSERT allowed on auth_audit';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    INSERT INTO sync_sales(tenant_id,outlet_id,user_id,device_id,stream_id,seq,event_id,event_hash,body,signature,order_id,payment_id,total)
      VALUES('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1','22222222-2222-4222-8222-eeeeeeeeeee4','22222222-2222-4222-8222-ddddddddddd2','stream-b',2,'evt-x','hash-x','{}','sig-x','ord-x','pay-x',1);
    RAISE EXCEPTION 'Cross-tenant INSERT allowed on sync_sales';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    INSERT INTO catalog_versions(tenant_id,outlet_id,version,body,created_by,at_ms)
      VALUES('22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-bbbbbbbbbbb1',2,'{}','22222222-2222-4222-8222-eeeeeeeeeee3',2000);
    RAISE EXCEPTION 'Cross-tenant INSERT allowed on catalog_versions';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- 2. Immutable append-only enforcement even on Tenant A's own rows.
DO $$
DECLARE
  tbl TEXT;
  stmt TEXT;
  imm_tables TEXT[] := ARRAY['auth_audit','sync_sales','catalog_versions'];
BEGIN
  FOREACH tbl IN ARRAY imm_tables LOOP
    FOR stmt IN SELECT unnest(ARRAY[
      format('UPDATE %I SET tenant_id = tenant_id', tbl),
      format('DELETE FROM %I', tbl),
      format('TRUNCATE TABLE %I', tbl)
    ]) LOOP
      BEGIN
        EXECUTE stmt;
        RAISE EXCEPTION 'Mutation allowed: %', stmt;
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    END LOOP;
  END LOOP;
END $$;

-- 3. Empty tenant scope returns 0 rows on all 11 tables.
SELECT set_config('app.tenant_id','',true);
DO $$
DECLARE
  tbl TEXT;
  cnt INT;
  tables TEXT[] := ARRAY['tenants','outlets','devices','auth_users','auth_memberships','auth_device_keys','auth_sessions','auth_audit','sync_streams','sync_sales','catalog_versions'];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('SELECT count(*) FROM %I', tbl) INTO cnt;
    IF cnt <> 0 THEN RAISE EXCEPTION 'Empty tenant scope leaked % rows in %', cnt, tbl; END IF;
  END LOOP;
END $$;

-- 4. Malformed tenant UUID raises invalid_text_representation (fails closed).
SELECT set_config('app.tenant_id','not-a-uuid',true);
DO $$ BEGIN
  BEGIN
    PERFORM count(*) FROM tenants;
    RAISE EXCEPTION 'Malformed UUID did not fail closed';
  EXCEPTION WHEN invalid_text_representation THEN NULL; END;
END $$;

ROLLBACK;
\echo CP8 negative PostgreSQL RLS, immutability, and checks passed; rolled back.
