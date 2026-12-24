-- DEV ONLY, do not run on production. Runtime role must not own tables or bypass RLS.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='tavora_runtime') THEN
 CREATE ROLE tavora_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD 'tavora_runtime_dev_only';
 END IF;
END $$;
ALTER ROLE tavora_runtime NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO tavora_runtime;
GRANT SELECT, INSERT, UPDATE ON tenants,outlets,devices,auth_users,auth_sessions TO tavora_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth_memberships TO tavora_runtime;
GRANT SELECT, INSERT ON auth_device_keys,auth_audit TO tavora_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON auth_audit FROM tavora_runtime;
GRANT SELECT, INSERT, UPDATE ON sync_streams TO tavora_runtime;
GRANT SELECT, INSERT ON sync_sales TO tavora_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON sync_sales FROM tavora_runtime;
GRANT SELECT, INSERT ON catalog_versions TO tavora_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON catalog_versions FROM tavora_runtime;
