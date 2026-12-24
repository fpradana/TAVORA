BEGIN;
CREATE TABLE catalog_versions(tenant_id UUID NOT NULL,outlet_id UUID NOT NULL,version BIGINT NOT NULL CHECK(version>0),body TEXT NOT NULL,created_by UUID NOT NULL,at_ms BIGINT NOT NULL,PRIMARY KEY(tenant_id,outlet_id,version),FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),FOREIGN KEY(tenant_id,created_by) REFERENCES auth_users(tenant_id,id));
ALTER TABLE catalog_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON catalog_versions USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
COMMIT;
