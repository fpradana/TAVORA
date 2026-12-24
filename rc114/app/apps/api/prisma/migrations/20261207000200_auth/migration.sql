BEGIN;
CREATE TABLE auth_users (
 tenant_id UUID NOT NULL REFERENCES tenants(tenant_id), id UUID NOT NULL, username TEXT NOT NULL, name TEXT NOT NULL,
 password_hash TEXT NOT NULL, is_owner BOOLEAN NOT NULL DEFAULT FALSE, active BOOLEAN NOT NULL DEFAULT TRUE,
 failed_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_count BETWEEN 0 AND 4), locked_until BIGINT NOT NULL DEFAULT 0 CHECK(locked_until>=0),
 PRIMARY KEY(tenant_id,id), UNIQUE(tenant_id,username)
);
CREATE UNIQUE INDEX auth_single_owner ON auth_users(tenant_id) WHERE is_owner;
CREATE TABLE auth_memberships (
 tenant_id UUID NOT NULL, outlet_id UUID NOT NULL, user_id UUID NOT NULL, role TEXT NOT NULL CHECK(role IN ('MGR','SUP','CASH','WAIT','KIT','INV','BUY','FIN')),
 PRIMARY KEY(tenant_id,outlet_id,user_id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,user_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE auth_device_keys (
 tenant_id UUID NOT NULL, outlet_id UUID NOT NULL, device_id UUID NOT NULL, secret_hash TEXT NOT NULL,
 PRIMARY KEY(tenant_id,outlet_id,device_id), FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);
CREATE TABLE auth_sessions (
 tenant_id UUID NOT NULL, id UUID NOT NULL, outlet_id UUID NOT NULL, user_id UUID NOT NULL, device_id UUID,
 token_hash TEXT NOT NULL UNIQUE, expires_ms BIGINT NOT NULL CHECK(expires_ms>0), revoked BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id), FOREIGN KEY(tenant_id,user_id) REFERENCES auth_users(tenant_id,id),
 FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);
CREATE INDEX auth_sessions_user ON auth_sessions(tenant_id,outlet_id,user_id);
CREATE INDEX auth_sessions_device ON auth_sessions(tenant_id,outlet_id,device_id);
CREATE TABLE auth_audit (
 tenant_id UUID NOT NULL, id UUID NOT NULL, actor_id UUID NOT NULL, outlet_id UUID, action TEXT NOT NULL, target_id UUID NOT NULL, at_ms BIGINT NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,actor_id) REFERENCES auth_users(tenant_id,id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE INDEX auth_audit_outlet ON auth_audit(tenant_id,outlet_id,at_ms);
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON tenants USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlets FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON outlets USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON devices USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE auth_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_users FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON auth_users USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE auth_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON auth_memberships USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE auth_device_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_device_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON auth_device_keys USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON auth_sessions USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
ALTER TABLE auth_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON auth_audit USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
COMMIT;
