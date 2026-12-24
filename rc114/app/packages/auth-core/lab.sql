
CREATE TABLE tenants (
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  currency TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id),
  CHECK (currency = 'IDR'),
  CHECK (status IN ('ACTIVE','SUSPENDED','ARCHIVED'))
);

CREATE TABLE outlets (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL,
  mode TEXT NOT NULL,
  cutoff_minutes INTEGER NOT NULL,
  stock_policy TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (mode IN ('QUICK','FULL')),
  CHECK (cutoff_minutes BETWEEN 0 AND 1439),
  UNIQUE (tenant_id,code)
);

CREATE TABLE devices (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  public_key TEXT NOT NULL,
  receipt_prefix TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  CHECK (kind IN ('TERMINAL','WAITER','KDS','HUB')),
  CHECK (status IN ('ACTIVE','REVOKED')),
  UNIQUE (tenant_id,outlet_id,receipt_prefix)
);

CREATE TABLE auth_users (
 tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id), id TEXT NOT NULL, username TEXT NOT NULL, name TEXT NOT NULL,
 password_hash TEXT NOT NULL, is_owner BOOLEAN NOT NULL DEFAULT FALSE, active BOOLEAN NOT NULL DEFAULT TRUE,
 failed_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_count BETWEEN 0 AND 4), locked_until INTEGER NOT NULL DEFAULT 0 CHECK(locked_until>=0),
 PRIMARY KEY(tenant_id,id), UNIQUE(tenant_id,username)
);
CREATE UNIQUE INDEX auth_single_owner ON auth_users(tenant_id) WHERE is_owner;
CREATE TABLE auth_memberships (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('MGR','SUP','CASH','WAIT','KIT','INV','BUY','FIN')),
 PRIMARY KEY(tenant_id,outlet_id,user_id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,user_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE auth_device_keys (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, device_id TEXT NOT NULL, secret_hash TEXT NOT NULL,
 PRIMARY KEY(tenant_id,outlet_id,device_id), FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);
CREATE TABLE auth_sessions (
 tenant_id TEXT NOT NULL, id TEXT NOT NULL, outlet_id TEXT NOT NULL, user_id TEXT NOT NULL, device_id TEXT,
 token_hash TEXT NOT NULL UNIQUE, expires_ms INTEGER NOT NULL CHECK(expires_ms>0), revoked BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id), FOREIGN KEY(tenant_id,user_id) REFERENCES auth_users(tenant_id,id),
 FOREIGN KEY(tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);
CREATE INDEX auth_sessions_user ON auth_sessions(tenant_id,outlet_id,user_id);
CREATE INDEX auth_sessions_device ON auth_sessions(tenant_id,outlet_id,device_id);
CREATE TABLE auth_audit (
 tenant_id TEXT NOT NULL, id TEXT NOT NULL, actor_id TEXT NOT NULL, outlet_id TEXT, action TEXT NOT NULL, target_id TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,actor_id) REFERENCES auth_users(tenant_id,id), FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE INDEX auth_audit_outlet ON auth_audit(tenant_id,outlet_id,at_ms);
