-- DEV 0.03 draft schema. Fresh database only; not production migrations.

PRAGMA foreign_keys = ON;

CREATE TABLE tenants (
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  currency TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id),
  CHECK (currency = 'IDR'),
  CHECK (status IN ('ACTIVE','SUSPENDED','ARCHIVED'))
) STRICT;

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
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (mode IN ('QUICK','FULL')),
  CHECK (cutoff_minutes BETWEEN 0 AND 1439),
  UNIQUE (tenant_id,code)
) STRICT;

CREATE TABLE users (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  login TEXT NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id,login)
) STRICT;

CREATE TABLE roles (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  protected INTEGER NOT NULL CHECK (protected IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  UNIQUE (tenant_id,name)
) STRICT;

CREATE TABLE role_permissions (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  role_id TEXT NOT NULL,
  permission TEXT NOT NULL,
  limit_minor INTEGER,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id),
  UNIQUE (tenant_id,role_id,permission)
) STRICT;

CREATE INDEX ix_role_permissions_role_id ON role_permissions (tenant_id,role_id);

CREATE TABLE user_roles (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,user_id,role_id)
) STRICT;

CREATE INDEX ix_user_roles_user_id ON user_roles (tenant_id,outlet_id,user_id);

CREATE INDEX ix_user_roles_role_id ON user_roles (tenant_id,outlet_id,role_id);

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
) STRICT;

CREATE TABLE offline_grants (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  policy_version INTEGER NOT NULL,
  signed_grant TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
) STRICT;

CREATE INDEX ix_offline_grants_user_id ON offline_grants (tenant_id,outlet_id,user_id);

CREATE INDEX ix_offline_grants_device_id ON offline_grants (tenant_id,outlet_id,device_id);

CREATE TABLE authority_epochs (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  epoch INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (epoch > 0),
  CHECK (status IN ('ACTIVE','DRAINING','CLOSED','FENCED')),
  UNIQUE (tenant_id,outlet_id,epoch)
) STRICT;

CREATE INDEX ix_authority_epochs_device_id ON authority_epochs (tenant_id,outlet_id,device_id);

CREATE TABLE categories (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  parent_id TEXT,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,parent_id) REFERENCES categories(tenant_id,id)
) STRICT;

CREATE INDEX ix_categories_parent_id ON categories (tenant_id,parent_id);

CREATE TABLE menu_items (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  category_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,category_id) REFERENCES categories(tenant_id,id),
  UNIQUE (tenant_id,sku)
) STRICT;

CREATE INDEX ix_menu_items_category_id ON menu_items (tenant_id,category_id);

CREATE TABLE variants (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,item_id) REFERENCES menu_items(tenant_id,id)
) STRICT;

CREATE INDEX ix_variants_item_id ON variants (tenant_id,item_id);

CREATE TABLE modifier_groups (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  min_select INTEGER NOT NULL,
  max_select INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (min_select >= 0 AND max_select >= min_select)
) STRICT;

CREATE TABLE modifier_options (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  group_id TEXT NOT NULL,
  name TEXT NOT NULL,
  delta_minor INTEGER NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,group_id) REFERENCES modifier_groups(tenant_id,id)
) STRICT;

CREATE INDEX ix_modifier_options_group_id ON modifier_options (tenant_id,group_id);

CREATE TABLE item_modifier_groups (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  item_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,item_id) REFERENCES menu_items(tenant_id,id),
  FOREIGN KEY (tenant_id,group_id) REFERENCES modifier_groups(tenant_id,id),
  UNIQUE (tenant_id,item_id,group_id)
) STRICT;

CREATE INDEX ix_item_modifier_groups_item_id ON item_modifier_groups (tenant_id,item_id);

CREATE INDEX ix_item_modifier_groups_group_id ON item_modifier_groups (tenant_id,group_id);

CREATE TABLE tax_profiles (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  revision INTEGER NOT NULL,
  service_bps INTEGER NOT NULL,
  tax_bps INTEGER NOT NULL,
  tax_mode TEXT NOT NULL,
  service_taxable INTEGER NOT NULL CHECK (service_taxable IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  CHECK (revision > 0),
  CHECK (service_bps BETWEEN 0 AND 10000),
  CHECK (tax_bps BETWEEN 0 AND 10000),
  CHECK (tax_mode IN ('EXCLUSIVE','INCLUSIVE')),
  UNIQUE (tenant_id,outlet_id,name,revision)
) STRICT;

CREATE TABLE prices (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  variant_id TEXT NOT NULL,
  tax_profile_id TEXT NOT NULL,
  price_minor INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  available INTEGER NOT NULL CHECK (available IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,tax_profile_id) REFERENCES tax_profiles(tenant_id,outlet_id,id),
  CHECK (price_minor >= 0),
  CHECK (revision > 0),
  UNIQUE (tenant_id,outlet_id,variant_id,revision)
) STRICT;

CREATE INDEX ix_prices_variant_id ON prices (tenant_id,outlet_id,variant_id);

CREATE INDEX ix_prices_tax_profile_id ON prices (tenant_id,outlet_id,tax_profile_id);

CREATE TABLE areas (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
) STRICT;

CREATE TABLE dining_tables (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  area_id TEXT NOT NULL,
  label TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  layout TEXT NOT NULL CHECK (layout IS NULL OR json_valid(layout)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,area_id) REFERENCES areas(tenant_id,outlet_id,id),
  CHECK (capacity > 0),
  UNIQUE (tenant_id,outlet_id,area_id,label)
) STRICT;

CREATE INDEX ix_dining_tables_area_id ON dining_tables (tenant_id,outlet_id,area_id);

CREATE TABLE shifts (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  business_date TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  opening_minor INTEGER NOT NULL,
  expected_minor INTEGER,
  counted_minor INTEGER,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES users(tenant_id,id),
  CHECK (opening_minor >= 0),
  CHECK (counted_minor IS NULL OR counted_minor >= 0),
  CHECK (status IN ('OPEN','CLOSING','CLOSED_PROVISIONAL','CLOSED_FINAL'))
) STRICT;

CREATE INDEX ix_shifts_device_id ON shifts (tenant_id,outlet_id,device_id);

CREATE INDEX ix_shifts_user_id ON shifts (tenant_id,outlet_id,user_id);

CREATE TABLE orders (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  owner_device_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  epoch INTEGER,
  authority_kind TEXT NOT NULL,
  shift_id TEXT,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  business_date TEXT NOT NULL,
  subtotal_minor INTEGER NOT NULL,
  discount_minor INTEGER NOT NULL,
  service_minor INTEGER NOT NULL,
  tax_minor INTEGER NOT NULL,
  rounding_minor INTEGER NOT NULL,
  total_minor INTEGER NOT NULL,
  pricing_snapshot TEXT NOT NULL CHECK (pricing_snapshot IS NULL OR json_valid(pricing_snapshot)),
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
) STRICT;

CREATE INDEX ix_orders_owner_device_id ON orders (tenant_id,outlet_id,owner_device_id);

CREATE INDEX ix_orders_actor_id ON orders (tenant_id,outlet_id,actor_id);

CREATE INDEX ix_orders_shift_id ON orders (tenant_id,outlet_id,shift_id);

CREATE TABLE order_lines (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id TEXT NOT NULL,
  variant_id TEXT,
  label TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit_minor INTEGER NOT NULL,
  discount_minor INTEGER NOT NULL,
  service_minor INTEGER NOT NULL,
  tax_minor INTEGER NOT NULL,
  total_minor INTEGER NOT NULL,
  status TEXT NOT NULL,
  snapshot TEXT NOT NULL CHECK (snapshot IS NULL OR json_valid(snapshot)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  CHECK (qty > 0),
  CHECK (unit_minor >= 0 AND discount_minor >= 0 AND service_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0),
  CHECK (status IN ('ACTIVE','VOID'))
) STRICT;

CREATE INDEX ix_order_lines_order_id ON order_lines (tenant_id,outlet_id,order_id);

CREATE INDEX ix_order_lines_variant_id ON order_lines (tenant_id,outlet_id,variant_id);

CREATE TABLE order_line_modifiers (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  line_id TEXT NOT NULL,
  option_id TEXT,
  label TEXT NOT NULL,
  delta_minor INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,option_id) REFERENCES modifier_options(tenant_id,id),
  CHECK (qty > 0)
) STRICT;

CREATE INDEX ix_order_line_modifiers_line_id ON order_line_modifiers (tenant_id,outlet_id,line_id);

CREATE INDEX ix_order_line_modifiers_option_id ON order_line_modifiers (tenant_id,outlet_id,option_id);

CREATE TABLE order_lineage (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,source_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,target_id) REFERENCES orders(tenant_id,outlet_id,id),
  CHECK (source_id <> target_id),
  CHECK (kind IN ('SPLIT','MERGE')),
  UNIQUE (tenant_id,outlet_id,source_id,target_id)
) STRICT;

CREATE INDEX ix_order_lineage_source_id ON order_lineage (tenant_id,outlet_id,source_id);

CREATE INDEX ix_order_lineage_target_id ON order_lineage (tenant_id,outlet_id,target_id);

CREATE TABLE table_assignments (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  table_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,table_id) REFERENCES dining_tables(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id)
) STRICT;

CREATE INDEX ix_table_assignments_table_id ON table_assignments (tenant_id,outlet_id,table_id);

CREATE INDEX ix_table_assignments_order_id ON table_assignments (tenant_id,outlet_id,order_id);

CREATE TABLE payment_intents (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id TEXT NOT NULL,
  shift_id TEXT,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  provider_ref TEXT,
  expires_at TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (status IN ('CREATED','PENDING','CAPTURED','FAILED','EXPIRED','REVIEW'))
) STRICT;

CREATE INDEX ix_payment_intents_order_id ON payment_intents (tenant_id,outlet_id,order_id);

CREATE INDEX ix_payment_intents_shift_id ON payment_intents (tenant_id,outlet_id,shift_id);

CREATE TABLE payments (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  intent_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  shift_id TEXT,
  method TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  received_minor INTEGER,
  change_minor INTEGER,
  captured_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,intent_id) REFERENCES payment_intents(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (method <> 'CASH' OR (shift_id IS NOT NULL AND received_minor IS NOT NULL AND change_minor IS NOT NULL AND change_minor >= 0 AND received_minor = amount_minor + change_minor)),
  UNIQUE (tenant_id,outlet_id,intent_id)
) STRICT;

CREATE INDEX ix_payments_intent_id ON payments (tenant_id,outlet_id,intent_id);

CREATE INDEX ix_payments_order_id ON payments (tenant_id,outlet_id,order_id);

CREATE INDEX ix_payments_shift_id ON payments (tenant_id,outlet_id,shift_id);

CREATE TABLE approvals (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  requester_id TEXT NOT NULL,
  approver_id TEXT,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  status TEXT NOT NULL,
  reason TEXT NOT NULL,
  approved_at TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,requester_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,approver_id) REFERENCES users(tenant_id,id),
  CHECK (approver_id IS NULL OR approver_id <> requester_id)
) STRICT;

CREATE INDEX ix_approvals_requester_id ON approvals (tenant_id,outlet_id,requester_id);

CREATE INDEX ix_approvals_approver_id ON approvals (tenant_id,outlet_id,approver_id);

CREATE TABLE refunds (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  payment_id TEXT NOT NULL,
  approval_id TEXT,
  shift_id TEXT,
  status TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,payment_id) REFERENCES payments(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,approval_id) REFERENCES approvals(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  CHECK (amount_minor > 0),
  CHECK (status IN ('REQUESTED','APPROVED','EXECUTING','SUCCEEDED','FAILED','REVIEW','REJECTED'))
) STRICT;

CREATE INDEX ix_refunds_payment_id ON refunds (tenant_id,outlet_id,payment_id);

CREATE INDEX ix_refunds_approval_id ON refunds (tenant_id,outlet_id,approval_id);

CREATE INDEX ix_refunds_shift_id ON refunds (tenant_id,outlet_id,shift_id);

CREATE TABLE refund_lines (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  refund_id TEXT NOT NULL,
  line_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  amount_minor INTEGER NOT NULL,
  allocation TEXT NOT NULL CHECK (allocation IS NULL OR json_valid(allocation)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,refund_id) REFERENCES refunds(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  CHECK (qty > 0),
  CHECK (amount_minor >= 0)
) STRICT;

CREATE INDEX ix_refund_lines_refund_id ON refund_lines (tenant_id,outlet_id,refund_id);

CREATE INDEX ix_refund_lines_line_id ON refund_lines (tenant_id,outlet_id,line_id);

CREATE TABLE receipts (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  receipt_no TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  snapshot TEXT NOT NULL CHECK (snapshot IS NULL OR json_valid(snapshot)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,receipt_no),
  UNIQUE (tenant_id,outlet_id,order_id)
) STRICT;

CREATE INDEX ix_receipts_order_id ON receipts (tenant_id,outlet_id,order_id);

CREATE INDEX ix_receipts_device_id ON receipts (tenant_id,outlet_id,device_id);

CREATE TABLE cash_movements (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  shift_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  source_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,shift_id) REFERENCES shifts(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id),
  CHECK (amount_minor > 0),
  CHECK (kind IN ('SALE','REFUND','IN','OUT','ADJUST_IN','ADJUST_OUT')),
  UNIQUE (tenant_id,outlet_id,kind,source_id)
) STRICT;

CREATE INDEX ix_cash_movements_shift_id ON cash_movements (tenant_id,outlet_id,shift_id);

CREATE INDEX ix_cash_movements_actor_id ON cash_movements (tenant_id,outlet_id,actor_id);

CREATE TABLE financial_entries (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id TEXT,
  source_id TEXT NOT NULL,
  dimension TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  business_date TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,source_id,dimension)
) STRICT;

CREATE INDEX ix_financial_entries_order_id ON financial_entries (tenant_id,outlet_id,order_id);

CREATE TABLE printers (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  transport TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  capabilities TEXT NOT NULL CHECK (capabilities IS NULL OR json_valid(capabilities)),
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
) STRICT;

CREATE TABLE print_jobs (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  printer_id TEXT NOT NULL,
  receipt_id TEXT,
  source_id TEXT NOT NULL,
  job_kind TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL,
  payload TEXT NOT NULL CHECK (payload IS NULL OR json_valid(payload)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,printer_id) REFERENCES printers(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,receipt_id) REFERENCES receipts(tenant_id,outlet_id,id),
  CHECK (attempts >= 0),
  CHECK (status IN ('QUEUED','SENDING','SENT','FAILED','UNCERTAIN'))
) STRICT;

CREATE INDEX ix_print_jobs_printer_id ON print_jobs (tenant_id,outlet_id,printer_id);

CREATE INDEX ix_print_jobs_receipt_id ON print_jobs (tenant_id,outlet_id,receipt_id);

CREATE TABLE audit_events (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actor_id TEXT,
  device_id TEXT,
  action TEXT NOT NULL,
  target_id TEXT,
  occurred_at TEXT NOT NULL,
  detail TEXT NOT NULL CHECK (detail IS NULL OR json_valid(detail)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id)
) STRICT;

CREATE INDEX ix_audit_events_actor_id ON audit_events (tenant_id,outlet_id,actor_id);

CREATE INDEX ix_audit_events_device_id ON audit_events (tenant_id,outlet_id,device_id);

CREATE TABLE command_log (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id TEXT NOT NULL,
  command_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  result TEXT NOT NULL CHECK (result IS NULL OR json_valid(result)),
  committed_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,command_key)
) STRICT;

CREATE INDEX ix_command_log_device_id ON command_log (tenant_id,outlet_id,device_id);

CREATE TABLE domain_events (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id TEXT NOT NULL,
  stream_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  epoch INTEGER,
  event_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  aggregate_version INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (body IS NULL OR json_valid(body)),
  body_hash TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (seq > 0),
  CHECK (aggregate_version > 0),
  UNIQUE (tenant_id,outlet_id,stream_id,seq)
) STRICT;

CREATE INDEX ix_domain_events_device_id ON domain_events (tenant_id,outlet_id,device_id);

CREATE TABLE sync_outbox (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL,
  next_attempt_at TEXT,
  last_error TEXT,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,event_id) REFERENCES domain_events(tenant_id,outlet_id,id),
  CHECK (attempts >= 0),
  CHECK (status IN ('PENDING','SENDING','ACKED','CONFLICT','REJECTED')),
  UNIQUE (tenant_id,outlet_id,event_id)
) STRICT;

CREATE INDEX ix_sync_outbox_event_id ON sync_outbox (tenant_id,outlet_id,event_id);

CREATE TABLE sync_inbox (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id TEXT NOT NULL,
  body_hash TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,event_id)
) STRICT;

CREATE TABLE sync_cursors (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_id TEXT NOT NULL,
  stream_id TEXT NOT NULL,
  cursor INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,device_id) REFERENCES devices(tenant_id,outlet_id,id),
  CHECK (cursor >= 0),
  UNIQUE (tenant_id,outlet_id,device_id,stream_id)
) STRICT;

CREATE INDEX ix_sync_cursors_device_id ON sync_cursors (tenant_id,outlet_id,device_id);

CREATE TABLE sync_conflicts (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_id TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT NOT NULL CHECK (detail IS NULL OR json_valid(detail)),
  resolution TEXT CHECK (resolution IS NULL OR json_valid(resolution)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  UNIQUE (tenant_id,outlet_id,event_id)
) STRICT;

CREATE TABLE kitchen_stations (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  printer_id TEXT,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,printer_id) REFERENCES printers(tenant_id,outlet_id,id)
) STRICT;

CREATE INDEX ix_kitchen_stations_printer_id ON kitchen_stations (tenant_id,outlet_id,printer_id);

CREATE TABLE station_routes (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  category_id TEXT NOT NULL,
  station_id TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,category_id) REFERENCES categories(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,station_id) REFERENCES kitchen_stations(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,category_id,station_id)
) STRICT;

CREATE INDEX ix_station_routes_category_id ON station_routes (tenant_id,outlet_id,category_id);

CREATE INDEX ix_station_routes_station_id ON station_routes (tenant_id,outlet_id,station_id);

CREATE TABLE kitchen_tickets (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  order_id TEXT NOT NULL,
  station_id TEXT NOT NULL,
  order_revision INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,order_id) REFERENCES orders(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,station_id) REFERENCES kitchen_stations(tenant_id,outlet_id,id),
  UNIQUE (tenant_id,outlet_id,order_id,station_id,order_revision)
) STRICT;

CREATE INDEX ix_kitchen_tickets_order_id ON kitchen_tickets (tenant_id,outlet_id,order_id);

CREATE INDEX ix_kitchen_tickets_station_id ON kitchen_tickets (tenant_id,outlet_id,station_id);

CREATE TABLE kitchen_items (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ticket_id TEXT NOT NULL,
  line_id TEXT NOT NULL,
  qty_delta INTEGER NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,outlet_id,ticket_id) REFERENCES kitchen_tickets(tenant_id,outlet_id,id),
  FOREIGN KEY (tenant_id,outlet_id,line_id) REFERENCES order_lines(tenant_id,outlet_id,id),
  CHECK (qty_delta <> 0),
  CHECK (status IN ('QUEUED','PREPARING','READY','SERVED','CANCELLED'))
) STRICT;

CREATE INDEX ix_kitchen_items_ticket_id ON kitchen_items (tenant_id,outlet_id,ticket_id);

CREATE INDEX ix_kitchen_items_line_id ON kitchen_items (tenant_id,outlet_id,line_id);

CREATE TABLE units (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  code TEXT NOT NULL,
  dimension TEXT NOT NULL,
  numerator INTEGER NOT NULL,
  denominator INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  CHECK (numerator > 0 AND denominator > 0),
  UNIQUE (tenant_id,code)
) STRICT;

CREATE TABLE ingredients (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit_id TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0,1)),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,unit_id) REFERENCES units(tenant_id,id),
  UNIQUE (tenant_id,sku)
) STRICT;

CREATE INDEX ix_ingredients_unit_id ON ingredients (tenant_id,unit_id);

CREATE TABLE recipes (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  variant_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  yield_qty INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,variant_id) REFERENCES variants(tenant_id,id),
  CHECK (revision > 0 AND yield_qty > 0),
  UNIQUE (tenant_id,variant_id,revision)
) STRICT;

CREATE INDEX ix_recipes_variant_id ON recipes (tenant_id,variant_id);

CREATE TABLE recipe_lines (
  tenant_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipe_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  qty_scaled INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,recipe_id) REFERENCES recipes(tenant_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled > 0),
  UNIQUE (tenant_id,recipe_id,ingredient_id)
) STRICT;

CREATE INDEX ix_recipe_lines_recipe_id ON recipe_lines (tenant_id,recipe_id);

CREATE INDEX ix_recipe_lines_ingredient_id ON recipe_lines (tenant_id,ingredient_id);

CREATE TABLE stock_movements (
  tenant_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ingredient_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  qty_scaled INTEGER NOT NULL,
  value_minor INTEGER,
  occurred_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, outlet_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
  FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
  FOREIGN KEY (tenant_id,ingredient_id) REFERENCES ingredients(tenant_id,id),
  CHECK (qty_scaled <> 0),
  UNIQUE (tenant_id,outlet_id,ingredient_id,source_id,kind)
) STRICT;

CREATE INDEX ix_stock_movements_ingredient_id ON stock_movements (tenant_id,outlet_id,ingredient_id);

CREATE UNIQUE INDEX ux_active_table ON table_assignments(tenant_id,outlet_id,table_id) WHERE active = 1;

CREATE UNIQUE INDEX ux_active_order_table ON table_assignments(tenant_id,outlet_id,order_id) WHERE active = 1;

CREATE UNIQUE INDEX ux_active_epoch ON authority_epochs(tenant_id,outlet_id) WHERE status IN ('ACTIVE','DRAINING');

CREATE UNIQUE INDEX ux_active_shift ON shifts(tenant_id,outlet_id,device_id) WHERE status IN ('OPEN','CLOSING');

CREATE INDEX ix_outbox_pending ON sync_outbox(tenant_id,outlet_id,status,next_attempt_at);

CREATE INDEX ix_order_date ON orders(tenant_id,outlet_id,business_date,status);
