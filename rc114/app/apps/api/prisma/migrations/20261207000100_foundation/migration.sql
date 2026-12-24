BEGIN;
CREATE TABLE tenants (
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  currency TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id),
  CHECK (currency = 'IDR'),
  CHECK (status IN ('ACTIVE','SUSPENDED','ARCHIVED'))
);

CREATE TABLE outlets (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL,
  mode TEXT NOT NULL,
  cutoff_minutes BIGINT NOT NULL,
  stock_policy TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (mode IN ('QUICK','FULL')),
  CHECK (cutoff_minutes BETWEEN 0 AND 1439),
  UNIQUE (tenant_id,code)
);

CREATE TABLE devices (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
COMMIT;
