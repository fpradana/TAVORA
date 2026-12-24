-- DEV 0.03 draft schema. Fresh database only; not production migrations.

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

CREATE TABLE users (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  login TEXT NOT NULL,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id,login)
);

CREATE TABLE roles (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  protected BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id,name)
);

CREATE TABLE role_permissions (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  role_id UUID NOT NULL,
  permission TEXT NOT NULL,
  limit_minor BIGINT,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id),
  UNIQUE (tenant_id,role_id,permission)
);

CREATE INDEX ix_role_permissions_role_id ON role_permissions (tenant_id,role_id);

CREATE TABLE user_roles (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id UUID NOT NULL,
  role_id UUID NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,user_id,role_id)
);

CREATE INDEX ix_user_roles_user_id ON user_roles (tenant_id,outlet_id,user_id);

CREATE INDEX ix_user_roles_role_id ON user_roles (tenant_id,outlet_id,role_id);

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

CREATE TABLE auth_credentials (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id UUID NOT NULL,
  password_hash TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  UNIQUE (tenant_id,user_id)
);

CREATE INDEX ix_auth_credentials_user_id ON auth_credentials (tenant_id,user_id);

CREATE TABLE offline_grants (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id UUID NOT NULL,
  device_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  policy_version BIGINT NOT NULL,
  signed_grant TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);

CREATE INDEX ix_offline_grants_user_id ON offline_grants (tenant_id,outlet_id,user_id);

CREATE INDEX ix_offline_grants_device_id ON offline_grants (tenant_id,outlet_id,device_id);

CREATE TABLE authority_epochs (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  epoch BIGINT NOT NULL,
  device_id UUID NOT NULL,
  status TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (epoch > 0),
  CHECK (status IN ('ACTIVE','DRAINING','CLOSED','FENCED')),
  UNIQUE (tenant_id,outlet_id,epoch)
);

CREATE INDEX ix_authority_epochs_device_id ON authority_epochs (tenant_id,outlet_id,device_id);

CREATE TABLE categories (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  parent_id UUID,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,parent_id) REFERENCES categories(tenant_id,id)
);

CREATE INDEX ix_categories_parent_id ON categories (tenant_id,parent_id);

CREATE TABLE menu_items (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  category_id UUID NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,category_id) REFERENCES categories(tenant_id,id),
  UNIQUE (tenant_id,sku)
);

CREATE INDEX ix_menu_items_category_id ON menu_items (tenant_id,category_id);

CREATE TABLE variants (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  item_id UUID NOT NULL,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,item_id) REFERENCES menu_items(tenant_id,id)
);

CREATE INDEX ix_variants_item_id ON variants (tenant_id,item_id);

CREATE TABLE modifier_groups (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  min_select BIGINT NOT NULL,
  max_select BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (min_select >= 0 AND max_select >= min_select)
);

CREATE TABLE modifier_options (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  group_id UUID NOT NULL,
  name TEXT NOT NULL,
  delta_minor BIGINT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,group_id) REFERENCES modifier_groups(tenant_id,id)
);

CREATE INDEX ix_modifier_options_group_id ON modifier_options (tenant_id,group_id);

CREATE TABLE item_modifier_groups (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  item_id UUID NOT NULL,
  group_id UUID NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,item_id) REFERENCES menu_items(tenant_id,id),
  FOREIGN KEY (tenant_id,group_id) REFERENCES modifier_groups(tenant_id,id),
  UNIQUE (tenant_id,item_id,group_id)
);

CREATE INDEX ix_item_modifier_groups_item_id ON item_modifier_groups (tenant_id,item_id);

CREATE INDEX ix_item_modifier_groups_group_id ON item_modifier_groups (tenant_id,group_id);

CREATE TABLE tax_profiles (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  revision BIGINT NOT NULL,
  service_bps BIGINT NOT NULL,
  tax_bps BIGINT NOT NULL,
  tax_mode TEXT NOT NULL,
  service_taxable BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  CHECK (revision > 0),
  CHECK (service_bps BETWEEN 0 AND 10000),
  CHECK (tax_bps BETWEEN 0 AND 10000),
  CHECK (tax_mode IN ('EXCLUSIVE','INCLUSIVE')),
  UNIQUE (tenant_id,outlet_id,name,revision)
);

CREATE TABLE prices (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  variant_id UUID NOT NULL,
  tax_profile_id UUID NOT NULL,
  price_minor BIGINT NOT NULL,
  revision BIGINT NOT NULL,
  available BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,tax_profile_id) REFERENCES tax_profiles(tenant_id,outlet_id,id),
  CHECK (price_minor >= 0),
  CHECK (revision > 0),
  UNIQUE (tenant_id,outlet_id,variant_id,revision)
);

CREATE INDEX ix_prices_variant_id ON prices (tenant_id,outlet_id,variant_id);

CREATE INDEX ix_prices_tax_profile_id ON prices (tenant_id,outlet_id,tax_profile_id);

CREATE TABLE catalog_imports (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actor_id UUID NOT NULL,
  status TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  summary JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id)
);

CREATE INDEX ix_catalog_imports_actor_id ON catalog_imports (tenant_id,outlet_id,actor_id);

CREATE TABLE areas (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);

CREATE TABLE dining_tables (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  area_id UUID NOT NULL,
  label TEXT NOT NULL,
  capacity BIGINT NOT NULL,
  active BOOLEAN NOT NULL,
  layout JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,area_id) REFERENCES areas(tenant_id,outlet_id,id),
  CHECK (capacity > 0),
  UNIQUE (tenant_id,outlet_id,area_id,label)
);

CREATE INDEX ix_dining_tables_area_id ON dining_tables (tenant_id,outlet_id,area_id);

CREATE TABLE shifts (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id UUID NOT NULL,
  user_id UUID NOT NULL,
  status TEXT NOT NULL,
  business_date TEXT NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  opening_minor BIGINT NOT NULL,
  expected_minor BIGINT,
  counted_minor BIGINT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  CHECK (opening_minor >= 0),
  CHECK (counted_minor IS NULL OR counted_minor >= 0),
  CHECK (status IN ('OPEN','CLOSING','CLOSED_PROVISIONAL','CLOSED_FINAL'))
);

CREATE INDEX ix_shifts_device_id ON shifts (tenant_id,outlet_id,device_id);

CREATE INDEX ix_shifts_user_id ON shifts (tenant_id,outlet_id,user_id);

CREATE TABLE orders (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  owner_device_id UUID NOT NULL,
  actor_id UUID NOT NULL,
  epoch BIGINT,
  authority_kind TEXT NOT NULL,
  shift_id UUID,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  business_date TEXT NOT NULL,
  subtotal_minor BIGINT NOT NULL,
  discount_minor BIGINT NOT NULL,
  service_minor BIGINT NOT NULL,
  tax_minor BIGINT NOT NULL,
  rounding_minor BIGINT NOT NULL,
  total_minor BIGINT NOT NULL,
  pricing_snapshot JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,owner_device_id) REFERENCES devices(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (authority_kind IN ('HUB','DEVICE','CLOUD')),
  CHECK (status IN ('DRAFT','OPEN','CLOSED','CANCELLED','MERGED','SPLIT')),
  CHECK (kind IN ('DINE_IN','TAKEAWAY','DELIVERY')),
  CHECK (subtotal_minor >= 0 AND discount_minor BETWEEN 0 AND subtotal_minor),
  CHECK (service_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0),
  CHECK (authority_kind <> 'HUB' OR epoch IS NOT NULL)
);

CREATE INDEX ix_orders_owner_device_id ON orders (tenant_id,outlet_id,owner_device_id);

CREATE INDEX ix_orders_actor_id ON orders (tenant_id,outlet_id,actor_id);

CREATE INDEX ix_orders_shift_id ON orders (tenant_id,outlet_id,shift_id);

CREATE TABLE order_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id UUID NOT NULL,
  variant_id UUID,
  label TEXT NOT NULL,
  qty BIGINT NOT NULL,
  unit_minor BIGINT NOT NULL,
  discount_minor BIGINT NOT NULL,
  service_minor BIGINT NOT NULL,
  tax_minor BIGINT NOT NULL,
  total_minor BIGINT NOT NULL,
  status TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  CHECK (qty > 0),
  CHECK (unit_minor >= 0 AND discount_minor >= 0 AND service_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0),
  CHECK (status IN ('ACTIVE','VOID'))
);

CREATE INDEX ix_order_lines_order_id ON order_lines (tenant_id,outlet_id,order_id);

CREATE INDEX ix_order_lines_variant_id ON order_lines (tenant_id,outlet_id,variant_id);

CREATE TABLE order_line_modifiers (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  line_id UUID NOT NULL,
  option_id UUID,
  label TEXT NOT NULL,
  delta_minor BIGINT NOT NULL,
  qty BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,option_id) REFERENCES modifier_options(tenant_id,id),
  CHECK (qty > 0)
);

CREATE INDEX ix_order_line_modifiers_line_id ON order_line_modifiers (tenant_id,outlet_id,line_id);

CREATE INDEX ix_order_line_modifiers_option_id ON order_line_modifiers (tenant_id,outlet_id,option_id);

CREATE TABLE order_lineage (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source_id UUID NOT NULL,
  target_id UUID NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,source_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,target_id) REFERENCES orders(tenant_id,outlet_id,id),
  CHECK (source_id <> target_id),
  CHECK (kind IN ('SPLIT','MERGE')),
  UNIQUE (tenant_id,outlet_id,source_id,target_id)
);

CREATE INDEX ix_order_lineage_source_id ON order_lineage (tenant_id,outlet_id,source_id);

CREATE INDEX ix_order_lineage_target_id ON order_lineage (tenant_id,outlet_id,target_id);

CREATE TABLE table_assignments (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  table_id UUID NOT NULL,
  order_id UUID NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,table_id) REFERENCES dining_tables(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id)
);

CREATE INDEX ix_table_assignments_table_id ON table_assignments (tenant_id,outlet_id,table_id);

CREATE INDEX ix_table_assignments_order_id ON table_assignments (tenant_id,outlet_id,order_id);

CREATE TABLE reservations (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  table_id UUID NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  party_size BIGINT NOT NULL,
  status TEXT NOT NULL,
  contact JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,table_id) REFERENCES dining_tables(tenant_id,outlet_id,id),
  CHECK (ends_at > starts_at),
  CHECK (party_size > 0)
);

CREATE INDEX ix_reservations_table_id ON reservations (tenant_id,outlet_id,table_id);

CREATE TABLE payment_intents (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id UUID NOT NULL,
  shift_id UUID,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  provider_ref TEXT,
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (status IN ('CREATED','PENDING','CAPTURED','FAILED','EXPIRED','REVIEW'))
);

CREATE INDEX ix_payment_intents_order_id ON payment_intents (tenant_id,outlet_id,order_id);

CREATE INDEX ix_payment_intents_shift_id ON payment_intents (tenant_id,outlet_id,shift_id);

CREATE TABLE payments (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  intent_id UUID NOT NULL,
  order_id UUID NOT NULL,
  shift_id UUID,
  method TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  received_minor BIGINT,
  change_minor BIGINT,
  captured_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,intent_id) REFERENCES payment_intents(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (method <> 'CASH' OR (shift_id IS NOT NULL AND received_minor IS NOT NULL AND change_minor IS NOT NULL AND change_minor >= 0 AND received_minor = amount_minor + change_minor)),
  UNIQUE (tenant_id,outlet_id,intent_id)
);

CREATE INDEX ix_payments_intent_id ON payments (tenant_id,outlet_id,intent_id);

CREATE INDEX ix_payments_order_id ON payments (tenant_id,outlet_id,order_id);

CREATE INDEX ix_payments_shift_id ON payments (tenant_id,outlet_id,shift_id);

CREATE TABLE provider_events (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  provider TEXT NOT NULL,
  event_key TEXT NOT NULL,
  body_hash TEXT NOT NULL,
  intent_id UUID NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,intent_id) REFERENCES payment_intents(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,provider,event_key)
);

CREATE INDEX ix_provider_events_intent_id ON provider_events (tenant_id,outlet_id,intent_id);

CREATE TABLE approvals (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  requester_id UUID NOT NULL,
  approver_id UUID,
  action TEXT NOT NULL,
  target_id UUID NOT NULL,
  status TEXT NOT NULL,
  reason TEXT NOT NULL,
  approved_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,requester_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,approver_id) REFERENCES users(tenant_id,id),
  CHECK (approver_id IS NULL OR approver_id <> requester_id)
);

CREATE INDEX ix_approvals_requester_id ON approvals (tenant_id,outlet_id,requester_id);

CREATE INDEX ix_approvals_approver_id ON approvals (tenant_id,outlet_id,approver_id);

CREATE TABLE refunds (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  payment_id UUID NOT NULL,
  approval_id UUID,
  shift_id UUID,
  status TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,payment_id) REFERENCES payments(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,approval_id) REFERENCES approvals(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (status IN ('REQUESTED','APPROVED','EXECUTING','SUCCEEDED','FAILED','REVIEW','REJECTED'))
);

CREATE INDEX ix_refunds_payment_id ON refunds (tenant_id,outlet_id,payment_id);

CREATE INDEX ix_refunds_approval_id ON refunds (tenant_id,outlet_id,approval_id);

CREATE INDEX ix_refunds_shift_id ON refunds (tenant_id,outlet_id,shift_id);

CREATE TABLE refund_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  refund_id UUID NOT NULL,
  line_id UUID NOT NULL,
  qty BIGINT NOT NULL,
  amount_minor BIGINT NOT NULL,
  allocation JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,refund_id) REFERENCES refunds(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  CHECK (qty > 0),
  CHECK (amount_minor >= 0)
);

CREATE INDEX ix_refund_lines_refund_id ON refund_lines (tenant_id,outlet_id,refund_id);

CREATE INDEX ix_refund_lines_line_id ON refund_lines (tenant_id,outlet_id,line_id);

CREATE TABLE receipts (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id UUID NOT NULL,
  device_id UUID NOT NULL,
  receipt_no TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL,
  snapshot JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,receipt_no),
  UNIQUE (tenant_id,outlet_id,order_id)
);

CREATE INDEX ix_receipts_order_id ON receipts (tenant_id,outlet_id,order_id);

CREATE INDEX ix_receipts_device_id ON receipts (tenant_id,outlet_id,device_id);

CREATE TABLE cash_movements (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  shift_id UUID NOT NULL,
  actor_id UUID NOT NULL,
  kind TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  source_id UUID NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id),
  CHECK (amount_minor > 0),
  CHECK (kind IN ('SALE','REFUND','IN','OUT','ADJUST_IN','ADJUST_OUT')),
  UNIQUE (tenant_id,outlet_id,kind,source_id)
);

CREATE INDEX ix_cash_movements_shift_id ON cash_movements (tenant_id,outlet_id,shift_id);

CREATE INDEX ix_cash_movements_actor_id ON cash_movements (tenant_id,outlet_id,actor_id);

CREATE TABLE financial_entries (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id UUID,
  source_id UUID NOT NULL,
  dimension TEXT NOT NULL,
  amount_minor BIGINT NOT NULL,
  business_date TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,source_id,dimension)
);

CREATE INDEX ix_financial_entries_order_id ON financial_entries (tenant_id,outlet_id,order_id);

CREATE TABLE printers (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  transport TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  capabilities JSONB NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);

CREATE TABLE print_jobs (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  printer_id UUID NOT NULL,
  receipt_id UUID,
  source_id UUID NOT NULL,
  job_kind TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts BIGINT NOT NULL,
  payload JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,printer_id) REFERENCES printers(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,receipt_id) REFERENCES receipts(tenant_id,outlet_id,id),
  CHECK (attempts >= 0),
  CHECK (status IN ('QUEUED','SENDING','SENT','FAILED','UNCERTAIN'))
);

CREATE INDEX ix_print_jobs_printer_id ON print_jobs (tenant_id,outlet_id,printer_id);

CREATE INDEX ix_print_jobs_receipt_id ON print_jobs (tenant_id,outlet_id,receipt_id);

CREATE TABLE audit_events (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actor_id UUID,
  device_id UUID,
  action TEXT NOT NULL,
  target_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL,
  detail JSONB NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
);

CREATE INDEX ix_audit_events_actor_id ON audit_events (tenant_id,outlet_id,actor_id);

CREATE INDEX ix_audit_events_device_id ON audit_events (tenant_id,outlet_id,device_id);

CREATE TABLE command_log (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id UUID NOT NULL,
  command_key UUID NOT NULL,
  request_hash TEXT NOT NULL,
  result JSONB NOT NULL,
  committed_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,command_key)
);

CREATE INDEX ix_command_log_device_id ON command_log (tenant_id,outlet_id,device_id);

CREATE TABLE domain_events (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id UUID NOT NULL,
  stream_id UUID NOT NULL,
  seq BIGINT NOT NULL,
  epoch BIGINT,
  event_type TEXT NOT NULL,
  aggregate_id UUID NOT NULL,
  aggregate_version BIGINT NOT NULL,
  body JSONB NOT NULL,
  body_hash TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (seq > 0),
  CHECK (aggregate_version > 0),
  UNIQUE (tenant_id,outlet_id,stream_id,seq)
);

CREATE INDEX ix_domain_events_device_id ON domain_events (tenant_id,outlet_id,device_id);

CREATE TABLE sync_outbox (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id UUID NOT NULL,
  status TEXT NOT NULL,
  attempts BIGINT NOT NULL,
  next_attempt_at TIMESTAMPTZ,
  last_error TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,event_id) REFERENCES domain_events(tenant_id,outlet_id,id),
  CHECK (attempts >= 0),
  CHECK (status IN ('PENDING','SENDING','ACKED','CONFLICT','REJECTED')),
  UNIQUE (tenant_id,outlet_id,event_id)
);

CREATE INDEX ix_sync_outbox_event_id ON sync_outbox (tenant_id,outlet_id,event_id);

CREATE TABLE sync_inbox (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id UUID NOT NULL,
  body_hash TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,event_id)
);

CREATE TABLE sync_cursors (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id UUID NOT NULL,
  stream_id UUID NOT NULL,
  cursor BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (cursor >= 0),
  UNIQUE (tenant_id,outlet_id,device_id,stream_id)
);

CREATE INDEX ix_sync_cursors_device_id ON sync_cursors (tenant_id,outlet_id,device_id);

CREATE TABLE sync_conflicts (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id UUID NOT NULL,
  reason_code TEXT NOT NULL,
  status TEXT NOT NULL,
  detail JSONB NOT NULL,
  resolution JSONB,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,event_id)
);

CREATE TABLE kitchen_stations (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  printer_id UUID,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,printer_id) REFERENCES printers(tenant_id,outlet_id,id)
);

CREATE INDEX ix_kitchen_stations_printer_id ON kitchen_stations (tenant_id,outlet_id,printer_id);

CREATE TABLE station_routes (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  category_id UUID NOT NULL,
  station_id UUID NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,category_id) REFERENCES categories(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,station_id) REFERENCES kitchen_stations(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,category_id,station_id)
);

CREATE INDEX ix_station_routes_category_id ON station_routes (tenant_id,outlet_id,category_id);

CREATE INDEX ix_station_routes_station_id ON station_routes (tenant_id,outlet_id,station_id);

CREATE TABLE kitchen_tickets (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id UUID NOT NULL,
  station_id UUID NOT NULL,
  order_revision BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,station_id) REFERENCES kitchen_stations(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,order_id,station_id,order_revision)
);

CREATE INDEX ix_kitchen_tickets_order_id ON kitchen_tickets (tenant_id,outlet_id,order_id);

CREATE INDEX ix_kitchen_tickets_station_id ON kitchen_tickets (tenant_id,outlet_id,station_id);

CREATE TABLE kitchen_items (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ticket_id UUID NOT NULL,
  line_id UUID NOT NULL,
  qty_delta BIGINT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,ticket_id) REFERENCES kitchen_tickets(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  CHECK (qty_delta <> 0),
  CHECK (status IN ('QUEUED','PREPARING','READY','SERVED','CANCELLED'))
);

CREATE INDEX ix_kitchen_items_ticket_id ON kitchen_items (tenant_id,outlet_id,ticket_id);

CREATE INDEX ix_kitchen_items_line_id ON kitchen_items (tenant_id,outlet_id,line_id);

CREATE TABLE units (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  code TEXT NOT NULL,
  dimension TEXT NOT NULL,
  numerator BIGINT NOT NULL,
  denominator BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (numerator > 0 AND denominator > 0),
  UNIQUE (tenant_id,code)
);

CREATE TABLE ingredients (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit_id UUID NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,unit_id) REFERENCES units(tenant_id,id),
  UNIQUE (tenant_id,sku)
);

CREATE INDEX ix_ingredients_unit_id ON ingredients (tenant_id,unit_id);

CREATE TABLE recipes (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  variant_id UUID NOT NULL,
  revision BIGINT NOT NULL,
  yield_qty BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  CHECK (revision > 0 AND yield_qty > 0),
  UNIQUE (tenant_id,variant_id,revision)
);

CREATE INDEX ix_recipes_variant_id ON recipes (tenant_id,variant_id);

CREATE TABLE recipe_lines (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipe_id UUID NOT NULL,
  ingredient_id UUID NOT NULL,
  qty_scaled BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,recipe_id) REFERENCES recipes(tenant_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled > 0),
  UNIQUE (tenant_id,recipe_id,ingredient_id)
);

CREATE INDEX ix_recipe_lines_recipe_id ON recipe_lines (tenant_id,recipe_id);

CREATE INDEX ix_recipe_lines_ingredient_id ON recipe_lines (tenant_id,ingredient_id);

CREATE TABLE stock_movements (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ingredient_id UUID NOT NULL,
  source_id UUID NOT NULL,
  kind TEXT NOT NULL,
  qty_scaled BIGINT NOT NULL,
  value_minor BIGINT,
  occurred_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled <> 0),
  UNIQUE (tenant_id,outlet_id,ingredient_id,source_id,kind)
);

CREATE INDEX ix_stock_movements_ingredient_id ON stock_movements (tenant_id,outlet_id,ingredient_id);

CREATE TABLE stock_counts (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL,
  snapshot_cursor BIGINT NOT NULL,
  actor_id UUID NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id)
);

CREATE INDEX ix_stock_counts_actor_id ON stock_counts (tenant_id,outlet_id,actor_id);

CREATE TABLE stock_count_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  count_id UUID NOT NULL,
  ingredient_id UUID NOT NULL,
  counted_scaled BIGINT NOT NULL,
  expected_scaled BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,count_id) REFERENCES stock_counts(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (counted_scaled >= 0),
  UNIQUE (tenant_id,outlet_id,count_id,ingredient_id)
);

CREATE INDEX ix_stock_count_lines_count_id ON stock_count_lines (tenant_id,outlet_id,count_id);

CREATE INDEX ix_stock_count_lines_ingredient_id ON stock_count_lines (tenant_id,outlet_id,ingredient_id);

CREATE TABLE export_jobs (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actor_id UUID NOT NULL,
  status TEXT NOT NULL,
  filters JSONB NOT NULL,
  object_key TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id)
);

CREATE INDEX ix_export_jobs_actor_id ON export_jobs (tenant_id,outlet_id,actor_id);

CREATE TABLE suppliers (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  contact JSONB NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE TABLE purchase_orders (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  supplier_id UUID NOT NULL,
  status TEXT NOT NULL,
  currency TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,supplier_id) REFERENCES suppliers(tenant_id,id)
);

CREATE INDEX ix_purchase_orders_supplier_id ON purchase_orders (tenant_id,outlet_id,supplier_id);

CREATE TABLE purchase_order_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  po_id UUID NOT NULL,
  ingredient_id UUID NOT NULL,
  qty_scaled BIGINT NOT NULL,
  cost_minor BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,po_id) REFERENCES purchase_orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled > 0 AND cost_minor >= 0)
);

CREATE INDEX ix_purchase_order_lines_po_id ON purchase_order_lines (tenant_id,outlet_id,po_id);

CREATE INDEX ix_purchase_order_lines_ingredient_id ON purchase_order_lines (tenant_id,outlet_id,ingredient_id);

CREATE TABLE goods_receipts (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  po_id UUID NOT NULL,
  status TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,po_id) REFERENCES purchase_orders(tenant_id,outlet_id,id)
);

CREATE INDEX ix_goods_receipts_po_id ON goods_receipts (tenant_id,outlet_id,po_id);

CREATE TABLE goods_receipt_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  receipt_id UUID NOT NULL,
  po_line_id UUID NOT NULL,
  qty_scaled BIGINT NOT NULL,
  cost_minor BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,receipt_id) REFERENCES goods_receipts(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,po_line_id) REFERENCES purchase_order_lines(tenant_id,outlet_id,id),
  CHECK (qty_scaled > 0 AND cost_minor >= 0)
);

CREATE INDEX ix_goods_receipt_lines_receipt_id ON goods_receipt_lines (tenant_id,outlet_id,receipt_id);

CREATE INDEX ix_goods_receipt_lines_po_line_id ON goods_receipt_lines (tenant_id,outlet_id,po_line_id);

CREATE TABLE stock_transfers (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  destination_outlet_id UUID NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,destination_outlet_id) REFERENCES outlets(tenant_id,id)
);

CREATE INDEX ix_stock_transfers_destination_outlet_id ON stock_transfers (tenant_id,outlet_id,destination_outlet_id);

CREATE TABLE stock_transfer_lines (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  transfer_id UUID NOT NULL,
  ingredient_id UUID NOT NULL,
  qty_scaled BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,transfer_id) REFERENCES stock_transfers(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled > 0)
);

CREATE INDEX ix_stock_transfer_lines_transfer_id ON stock_transfer_lines (tenant_id,outlet_id,transfer_id);

CREATE INDEX ix_stock_transfer_lines_ingredient_id ON stock_transfer_lines (tenant_id,outlet_id,ingredient_id);

CREATE TABLE production_batches (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipe_id UUID NOT NULL,
  status TEXT NOT NULL,
  output_scaled BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,recipe_id) REFERENCES recipes(tenant_id,id),
  CHECK (output_scaled > 0)
);

CREATE INDEX ix_production_batches_recipe_id ON production_batches (tenant_id,outlet_id,recipe_id);

CREATE TABLE customers (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  contact JSONB NOT NULL,
  consent JSONB NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE TABLE loyalty_movements (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  customer_id UUID NOT NULL,
  source_id UUID NOT NULL,
  points BIGINT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  CHECK (points <> 0),
  UNIQUE (tenant_id,outlet_id,customer_id,source_id)
);

CREATE INDEX ix_loyalty_movements_customer_id ON loyalty_movements (tenant_id,outlet_id,customer_id);

CREATE TABLE vouchers (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  code TEXT NOT NULL,
  policy JSONB NOT NULL,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id,code)
);

CREATE TABLE voucher_redemptions (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  voucher_id UUID NOT NULL,
  order_id UUID NOT NULL,
  customer_id UUID,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,voucher_id) REFERENCES vouchers(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,voucher_id,order_id)
);

CREATE INDEX ix_voucher_redemptions_voucher_id ON voucher_redemptions (tenant_id,outlet_id,voucher_id);

CREATE INDEX ix_voucher_redemptions_order_id ON voucher_redemptions (tenant_id,outlet_id,order_id);

CREATE INDEX ix_voucher_redemptions_customer_id ON voucher_redemptions (tenant_id,outlet_id,customer_id);

CREATE TABLE self_order_tokens (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  table_id UUID NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,table_id) REFERENCES dining_tables(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,token_hash)
);

CREATE INDEX ix_self_order_tokens_table_id ON self_order_tokens (tenant_id,outlet_id,table_id);

CREATE TABLE external_orders (
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  provider TEXT NOT NULL,
  external_id TEXT NOT NULL,
  order_id UUID,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,provider,external_id)
);

CREATE INDEX ix_external_orders_order_id ON external_orders (tenant_id,outlet_id,order_id);

CREATE TABLE subscriptions (
  tenant_id UUID NOT NULL,
  id UUID NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  entitlements JSONB NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE UNIQUE INDEX ux_active_table ON table_assignments(tenant_id,outlet_id,table_id) WHERE active = TRUE;

CREATE UNIQUE INDEX ux_active_order_table ON table_assignments(tenant_id,outlet_id,order_id) WHERE active = TRUE;

CREATE UNIQUE INDEX ux_active_epoch ON authority_epochs(tenant_id,outlet_id) WHERE status IN ('ACTIVE','DRAINING');

CREATE UNIQUE INDEX ux_active_shift ON shifts(tenant_id,outlet_id,device_id) WHERE status IN ('OPEN','CLOSING');

CREATE INDEX ix_outbox_pending ON sync_outbox(tenant_id,outlet_id,status,next_attempt_at);

CREATE INDEX ix_order_date ON orders(tenant_id,outlet_id,business_date,status);

-- Set via trusted middleware in a transaction; runtime role must NOT own tables or have BYPASSRLS.

-- Tenant boundary only: outlet membership and action authorization remain mandatory in service layer.

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

ALTER TABLE tenants FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON tenants USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;

ALTER TABLE outlets FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON outlets USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

ALTER TABLE users FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON users USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE roles FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON roles USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON role_permissions USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE user_roles FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON user_roles USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE devices ENABLE ROW LEVEL SECURITY;

ALTER TABLE devices FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON devices USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE auth_credentials ENABLE ROW LEVEL SECURITY;

ALTER TABLE auth_credentials FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON auth_credentials USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE offline_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE offline_grants FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON offline_grants USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE authority_epochs ENABLE ROW LEVEL SECURITY;

ALTER TABLE authority_epochs FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON authority_epochs USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE categories FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON categories USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE menu_items FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON menu_items USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE variants ENABLE ROW LEVEL SECURITY;

ALTER TABLE variants FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON variants USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE modifier_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE modifier_groups FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON modifier_groups USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE modifier_options ENABLE ROW LEVEL SECURITY;

ALTER TABLE modifier_options FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON modifier_options USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE item_modifier_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE item_modifier_groups FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON item_modifier_groups USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE tax_profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE tax_profiles FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON tax_profiles USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE prices ENABLE ROW LEVEL SECURITY;

ALTER TABLE prices FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON prices USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE catalog_imports ENABLE ROW LEVEL SECURITY;

ALTER TABLE catalog_imports FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON catalog_imports USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE areas ENABLE ROW LEVEL SECURITY;

ALTER TABLE areas FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON areas USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE dining_tables ENABLE ROW LEVEL SECURITY;

ALTER TABLE dining_tables FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON dining_tables USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;

ALTER TABLE shifts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON shifts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE orders FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON orders USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE order_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE order_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON order_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE order_line_modifiers ENABLE ROW LEVEL SECURITY;

ALTER TABLE order_line_modifiers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON order_line_modifiers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE order_lineage ENABLE ROW LEVEL SECURITY;

ALTER TABLE order_lineage FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON order_lineage USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE table_assignments ENABLE ROW LEVEL SECURITY;

ALTER TABLE table_assignments FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON table_assignments USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;

ALTER TABLE reservations FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON reservations USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE payment_intents ENABLE ROW LEVEL SECURITY;

ALTER TABLE payment_intents FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON payment_intents USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

ALTER TABLE payments FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON payments USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE provider_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE provider_events FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON provider_events USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;

ALTER TABLE approvals FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON approvals USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;

ALTER TABLE refunds FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON refunds USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE refund_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE refund_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON refund_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE receipts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON receipts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE cash_movements ENABLE ROW LEVEL SECURITY;

ALTER TABLE cash_movements FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON cash_movements USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE financial_entries ENABLE ROW LEVEL SECURITY;

ALTER TABLE financial_entries FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON financial_entries USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE printers ENABLE ROW LEVEL SECURITY;

ALTER TABLE printers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON printers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE print_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE print_jobs FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON print_jobs USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON audit_events USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE command_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE command_log FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON command_log USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE domain_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE domain_events FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON domain_events USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE sync_outbox ENABLE ROW LEVEL SECURITY;

ALTER TABLE sync_outbox FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON sync_outbox USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE sync_inbox ENABLE ROW LEVEL SECURITY;

ALTER TABLE sync_inbox FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON sync_inbox USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE sync_cursors ENABLE ROW LEVEL SECURITY;

ALTER TABLE sync_cursors FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON sync_cursors USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE sync_conflicts ENABLE ROW LEVEL SECURITY;

ALTER TABLE sync_conflicts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON sync_conflicts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE kitchen_stations ENABLE ROW LEVEL SECURITY;

ALTER TABLE kitchen_stations FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON kitchen_stations USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE station_routes ENABLE ROW LEVEL SECURITY;

ALTER TABLE station_routes FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON station_routes USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE kitchen_tickets ENABLE ROW LEVEL SECURITY;

ALTER TABLE kitchen_tickets FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON kitchen_tickets USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE kitchen_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE kitchen_items FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON kitchen_items USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE units ENABLE ROW LEVEL SECURITY;

ALTER TABLE units FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON units USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;

ALTER TABLE ingredients FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON ingredients USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;

ALTER TABLE recipes FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON recipes USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE recipe_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE recipe_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON recipe_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;

ALTER TABLE stock_movements FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON stock_movements USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE stock_counts ENABLE ROW LEVEL SECURITY;

ALTER TABLE stock_counts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON stock_counts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE stock_count_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE stock_count_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON stock_count_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE export_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE export_jobs FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON export_jobs USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;

ALTER TABLE suppliers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON suppliers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE purchase_orders FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON purchase_orders USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE purchase_order_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE purchase_order_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON purchase_order_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE goods_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE goods_receipts FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON goods_receipts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE goods_receipt_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE goods_receipt_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON goods_receipt_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE stock_transfers ENABLE ROW LEVEL SECURITY;

ALTER TABLE stock_transfers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON stock_transfers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE stock_transfer_lines ENABLE ROW LEVEL SECURITY;

ALTER TABLE stock_transfer_lines FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON stock_transfer_lines USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE production_batches ENABLE ROW LEVEL SECURITY;

ALTER TABLE production_batches FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON production_batches USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

ALTER TABLE customers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON customers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE loyalty_movements ENABLE ROW LEVEL SECURITY;

ALTER TABLE loyalty_movements FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON loyalty_movements USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;

ALTER TABLE vouchers FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON vouchers USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE voucher_redemptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE voucher_redemptions FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON voucher_redemptions USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE self_order_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE self_order_tokens FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON self_order_tokens USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE external_orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE external_orders FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON external_orders USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_boundary ON subscriptions USING (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true),'')::uuid);

COMMIT;
