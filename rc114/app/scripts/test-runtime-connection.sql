\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_user <> 'tavora_runtime' THEN RAISE EXCEPTION 'Wrong login role'; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles r WHERE (r.rolsuper OR r.rolbypassrls) AND pg_has_role(current_user,r.oid,'MEMBER')) THEN RAISE EXCEPTION 'Privileged runtime membership'; END IF;
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname='public' AND c.relname IN ('tenants','outlets','devices','auth_users','auth_memberships','auth_device_keys','auth_sessions','auth_audit','sync_streams','sync_sales','catalog_versions') AND c.relrowsecurity AND c.relforcerowsecurity AND NOT pg_has_role(current_user,c.relowner,'MEMBER'))<>11 THEN RAISE EXCEPTION 'Unsafe runtime schema'; END IF;
 IF EXISTS(SELECT 1 FROM tenants) OR EXISTS(SELECT 1 FROM auth_sessions) OR EXISTS(SELECT 1 FROM sync_sales) OR EXISTS(SELECT 1 FROM catalog_versions) THEN RAISE EXCEPTION 'Missing scope leaked rows'; END IF;
END $$;
ROLLBACK;
\echo Direct runtime login smoke passed.
