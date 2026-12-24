BEGIN;
CREATE TABLE sync_streams(tenant_id UUID NOT NULL,outlet_id UUID NOT NULL,user_id UUID NOT NULL,device_id UUID NOT NULL,stream_id TEXT NOT NULL,public_key TEXT NOT NULL,last_seq BIGINT NOT NULL CHECK(last_seq>=0),PRIMARY KEY(tenant_id,outlet_id,user_id,device_id,stream_id),FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),FOREIGN KEY(tenant_id,user_id) REFERENCES auth_users(tenant_id,id));
CREATE TABLE sync_sales(tenant_id UUID NOT NULL,outlet_id UUID NOT NULL,user_id UUID NOT NULL,device_id UUID NOT NULL,stream_id TEXT NOT NULL,seq BIGINT NOT NULL CHECK(seq>0),event_id TEXT NOT NULL,event_hash TEXT NOT NULL,body TEXT NOT NULL,signature TEXT NOT NULL,order_id TEXT NOT NULL,payment_id TEXT NOT NULL,total BIGINT NOT NULL CHECK(total>=0),PRIMARY KEY(tenant_id,outlet_id,user_id,device_id,stream_id,seq),UNIQUE(tenant_id,event_id),UNIQUE(tenant_id,order_id),UNIQUE(tenant_id,payment_id),FOREIGN KEY(tenant_id,outlet_id,user_id,device_id,stream_id) REFERENCES sync_streams(tenant_id,outlet_id,user_id,device_id,stream_id));

ALTER TABLE sync_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_streams FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON sync_streams USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);

ALTER TABLE sync_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_sales FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON sync_sales USING (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id',true),'')::uuid);
COMMIT;
