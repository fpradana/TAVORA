// Production Local Hub operational authority: tables, orders, KDS, shifts, payments, receipts, refunds.
import { randomUUID } from 'node:crypto';
import { AuthError, digest } from './auth.mjs';
import { CatalogError, emptyCatalog, quote as quoteCatalogItem } from '../../rc114/app/packages/catalog-core/index.js';
import { activeFinancialPolicy, calculateFinancials } from './financial.mjs';
import { applyOrderInventory } from './inventory.mjs';

const require = (ok, code, status = 400) => { if (!ok) throw new AuthError(code, status); };
const scope = s => [s.tenantId, s.outletId];
const text = (v, max, empty = false) => {
  require(typeof v === 'string' && v.trim().length <= max && (empty || v.trim().length > 0) && !/[\x00-\x1f\x7f]/.test(v), 'INVALID_TEXT');
  return v.trim();
};
const safeInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  require(Number.isSafeInteger(v) && v >= min && v <= max, 'INVALID_NUMBER');
  return v;
};

const canOrder = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('pos') || s.capabilities.includes('waiter'), 'FORBIDDEN', 403);
const canCashier = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('pos'), 'FORBIDDEN', 403);
const canKitchen = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('kitchen') || s.role === 'KIT', 'FORBIDDEN', 403);
const canManage = s => require(!s.deviceId && ['OWN', 'MGR'].includes(s.role), 'FORBIDDEN', 403);

const TENDER_METHODS = new Set(['CASH', 'MANUAL_CARD', 'MANUAL_QRIS']);

export const workspaceSchema = `
CREATE TABLE hub_customer_sessions (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, actor_key TEXT NOT NULL,
 table_id TEXT NOT NULL, customer_name TEXT NOT NULL, created_ms INTEGER NOT NULL, updated_ms INTEGER NOT NULL, active INTEGER NOT NULL,
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE UNIQUE INDEX hub_customer_session_active ON hub_customer_sessions(tenant_id,outlet_id,actor_key) WHERE active=1;
CREATE TABLE hub_customer_orders (
 order_id TEXT PRIMARY KEY REFERENCES hub_orders(id), session_id TEXT NOT NULL REFERENCES hub_customer_sessions(id)
);
CREATE TABLE hub_workspace_records (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, actor_key TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('SERVICE','HELD')), status TEXT NOT NULL, body TEXT NOT NULL,
 created_ms INTEGER NOT NULL, updated_ms INTEGER NOT NULL,
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
`;
const actorKey = s => s.userId + ':' + (s.deviceId ?? '');
async function activeCustomer(q,s,id) {
  const row=await q.get('SELECT * FROM hub_customer_sessions WHERE tenant_id=? AND outlet_id=? AND actor_key=? AND active=1',...scope(s),actorKey(s));
  if(id!==undefined) require(row && row.id===id,'STALE_CUSTOMER_SESSION',409);
  return row;
}
const customerView = row => row ? {sessionId:row.id,tableId:row.table_id,customerName:row.customer_name,createdAt:row.created_ms,updatedAt:row.updated_ms} : null;
async function verifyTable(q,s,id) {
  const row=await q.get('SELECT * FROM hub_tables WHERE tenant_id=? AND outlet_id=? AND id=?',...scope(s),id);
  require(row,'TABLE_NOT_FOUND',404);
  return row;
}
export const operationsSchema = `
CREATE TABLE hub_idempotency (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, action TEXT NOT NULL, command_id TEXT NOT NULL,
 request_hash TEXT NOT NULL, status_code INTEGER NOT NULL, response_json TEXT NOT NULL,
 at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,action,command_id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE hub_tables (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, id TEXT NOT NULL,
 name TEXT NOT NULL, area TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity>0),
 status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK(status IN ('AVAILABLE','OCCUPIED','BILL_REQUESTED')),
 PRIMARY KEY(tenant_id,outlet_id,id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE hub_shifts (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, operator_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('OPEN','CLOSED')),
 opening_float_idr INTEGER NOT NULL CHECK(opening_float_idr>=0),
 expected_cash_idr INTEGER, actual_cash_idr INTEGER, variance_idr INTEGER,
 variance_reason TEXT, variance_approved_by TEXT,
 opened_at_ms INTEGER NOT NULL CHECK(opened_at_ms>=0),
 closed_at_ms INTEGER,
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,operator_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE hub_cash_movements (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, shift_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('CASH_IN','CASH_OUT')),
 amount_idr INTEGER NOT NULL CHECK(amount_idr>0), reason TEXT NOT NULL,
 actor_id TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 FOREIGN KEY(shift_id) REFERENCES hub_shifts(id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE hub_orders (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 order_code TEXT NOT NULL, order_type TEXT NOT NULL CHECK(order_type IN ('DINE_IN','TAKEAWAY')),
 table_id TEXT, owner_user_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('OPEN','HELD','IN_KITCHEN','READY_TO_SERVE','SERVED','BILL_REQUESTED','PAID','VOIDED')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 catalog_version INTEGER NOT NULL CHECK(catalog_version>0),
 financial_version INTEGER NOT NULL CHECK(financial_version>0),
 policy_snapshot_json TEXT NOT NULL,
 subtotal_idr INTEGER NOT NULL CHECK(subtotal_idr>=0),
 discount_idr INTEGER NOT NULL DEFAULT 0 CHECK(discount_idr>=0),
 net_sales_idr INTEGER NOT NULL CHECK(net_sales_idr>=0),
 service_idr INTEGER NOT NULL CHECK(service_idr>=0),
 tax_idr INTEGER NOT NULL CHECK(tax_idr>=0),
 grand_total_idr INTEGER NOT NULL CHECK(grand_total_idr>=0),
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 updated_at_ms INTEGER NOT NULL CHECK(updated_at_ms>=0),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,owner_user_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE hub_order_items (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL,
 item_id TEXT NOT NULL, name TEXT NOT NULL, station TEXT NOT NULL,
 qty INTEGER NOT NULL CHECK(qty>0),
 unit_price_idr INTEGER NOT NULL CHECK(unit_price_idr>=0),
 modifier_idr INTEGER NOT NULL CHECK(modifier_idr>=0),
 variant_id TEXT, option_ids_json TEXT NOT NULL,
 gross_line_idr INTEGER NOT NULL CHECK(gross_line_idr>=0),
 kitchen_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(kitchen_status IN ('PENDING','QUEUED','READY')),
 ticket_id TEXT,
 FOREIGN KEY(order_id) REFERENCES hub_orders(id)
);
CREATE TABLE hub_kitchen_tickets (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL,
 station TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('QUEUED','PREPARING','READY','SERVED')),
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 started_at_ms INTEGER, ready_at_ms INTEGER,
 FOREIGN KEY(order_id) REFERENCES hub_orders(id)
);
CREATE TABLE hub_approvals (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('DISCOUNT','VOID','REFUND')),
 requested_by TEXT NOT NULL, amount_idr INTEGER NOT NULL CHECK(amount_idr>=0),
 reason TEXT NOT NULL, snapshot_hash TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED')),
 decided_by TEXT, decided_at_ms INTEGER, created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 FOREIGN KEY(order_id) REFERENCES hub_orders(id)
);
CREATE TABLE hub_payments (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL, shift_id TEXT NOT NULL,
 method TEXT NOT NULL CHECK(method IN ('CASH','MANUAL_CARD','MANUAL_QRIS')),
 amount_idr INTEGER NOT NULL CHECK(amount_idr>0),
 change_idr INTEGER NOT NULL DEFAULT 0 CHECK(change_idr>=0),
 actor_id TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 FOREIGN KEY(order_id) REFERENCES hub_orders(id),
 FOREIGN KEY(shift_id) REFERENCES hub_shifts(id)
);
CREATE TABLE hub_receipts (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL UNIQUE,
 receipt_number TEXT NOT NULL UNIQUE, snapshot_json TEXT NOT NULL,
 issued_by TEXT NOT NULL, issued_at_ms INTEGER NOT NULL CHECK(issued_at_ms>=0),
 FOREIGN KEY(order_id) REFERENCES hub_orders(id)
);
CREATE TABLE hub_refunds (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, order_id TEXT NOT NULL, shift_id TEXT NOT NULL,
 approval_id TEXT NOT NULL UNIQUE, method TEXT NOT NULL CHECK(method IN ('CASH','MANUAL_CARD','MANUAL_QRIS')),
 amount_idr INTEGER NOT NULL CHECK(amount_idr>0), reason TEXT NOT NULL,
 actor_id TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 FOREIGN KEY(order_id) REFERENCES hub_orders(id),
 FOREIGN KEY(shift_id) REFERENCES hub_shifts(id),
 FOREIGN KEY(approval_id) REFERENCES hub_approvals(id)
);
CREATE TRIGGER hub_shift_closed_immutable BEFORE UPDATE ON hub_shifts WHEN OLD.status='CLOSED' BEGIN SELECT RAISE(ABORT,'CLOSED_SHIFT_IMMUTABLE'); END;
CREATE TRIGGER hub_shift_delete_blocked BEFORE DELETE ON hub_shifts BEGIN SELECT RAISE(ABORT,'CLOSED_SHIFT_IMMUTABLE'); END;
CREATE TRIGGER hub_payment_immutable_u BEFORE UPDATE ON hub_payments BEGIN SELECT RAISE(ABORT,'PAYMENT_IMMUTABLE'); END;
CREATE TRIGGER hub_payment_immutable_d BEFORE DELETE ON hub_payments BEGIN SELECT RAISE(ABORT,'PAYMENT_IMMUTABLE'); END;
CREATE TRIGGER hub_receipt_immutable_u BEFORE UPDATE ON hub_receipts BEGIN SELECT RAISE(ABORT,'RECEIPT_IMMUTABLE'); END;
CREATE TRIGGER hub_receipt_immutable_d BEFORE DELETE ON hub_receipts BEGIN SELECT RAISE(ABORT,'RECEIPT_IMMUTABLE'); END;
CREATE TRIGGER hub_refund_immutable_u BEFORE UPDATE ON hub_refunds BEGIN SELECT RAISE(ABORT,'REFUND_IMMUTABLE'); END;
CREATE TRIGGER hub_refund_immutable_d BEFORE DELETE ON hub_refunds BEGIN SELECT RAISE(ABORT,'REFUND_IMMUTABLE'); END;
`;

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

async function withIdempotency(q, s, now, action, commandId, payload, fn) {
  if (commandId === undefined) return fn();
  const cmd = text(commandId, 128);
  const reqHash = digest(canonicalJson(payload));
  const existing = await q.get(
    'SELECT request_hash, response_json FROM hub_idempotency WHERE tenant_id=? AND outlet_id=? AND action=? AND command_id=?',
    ...scope(s), action, cmd,
  );
  if (existing) {
    require(existing.request_hash === reqHash, 'IDEMPOTENCY_PAYLOAD_MISMATCH', 409);
    return JSON.parse(existing.response_json);
  }
  const result = await fn();
  await q.run(
    'INSERT INTO hub_idempotency VALUES(?,?,?,?,?,?,?,?)',
    ...scope(s), action, cmd, reqHash, 200, JSON.stringify(result), now(),
  );
  return result;
}

async function getCatalogSnapshot(q, s, version = undefined) {
  const row = version === undefined
    ? await q.get('SELECT version, body FROM hub_catalog_versions WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1', ...scope(s))
    : await q.get('SELECT version, body FROM hub_catalog_versions WHERE tenant_id=? AND outlet_id=? AND version=?', ...scope(s), version);
  require(row, 'CATALOG_REQUIRED', 409);
  return { version: row.version, catalog: JSON.parse(row.body) };
}

function priceOrderItem(catalog, itemInput) {
  require(itemInput && typeof itemInput === 'object' && !Array.isArray(itemInput), 'INVALID_ORDER_LINES');
  require(!Object.hasOwn(itemInput, 'price') && !Object.hasOwn(itemInput, 'unitPrice'), 'CLIENT_PRICE_FORBIDDEN');
  let priced;
  try {
    priced = quoteCatalogItem({ ...emptyCatalog(), ...catalog }, {
      itemId: itemInput.itemId,
      qty: itemInput.qty,
      variantId: itemInput.variantId,
      optionIds: itemInput.optionIds ?? [],
    });
  } catch (err) {
    if (err instanceof CatalogError) throw new AuthError(err.code, 400);
    throw err;
  }
  const catItem = catalog.items.find(i => i.id === itemInput.itemId);
  const station = itemInput.station ? text(itemInput.station, 32) : (catItem?.categoryId === 'drinks' ? 'BAR' : 'KITCHEN');
  const gross = (priced.price + priced.modifier) * priced.qty;
  safeInt(gross);
  return {
    itemId: itemInput.itemId,
    name: catItem?.name ?? itemInput.itemId,
    station,
    qty: priced.qty,
    unitPriceIdr: priced.price,
    modifierIdr: priced.modifier,
    variantId: itemInput.variantId ?? null,
    optionIds: [...(itemInput.optionIds ?? [])].sort(),
    grossLineIdr: gross,
  };
}

function orderSnapshotHash(order, items) {
  return digest(canonicalJson({
    orderId: order.id,
    version: order.version,
    status: order.status,
    subtotalIdr: order.subtotal_idr,
    discountIdr: order.discount_idr,
    grandTotalIdr: order.grand_total_idr,
    items: items.map(i => [i.id, i.item_id, i.qty, i.gross_line_idr]),
  }));
}

async function recalculateOrder(q, order, policy, discountIdr, nowMs) {
  const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', order.id);
  require(items.length > 0, 'ORDER_EMPTY', 400);
  const calc = calculateFinancials(
    items.map(i => ({ itemId: i.item_id, qty: i.qty, unitPrice: i.unit_price_idr, modifier: i.modifier_idr })),
    policy,
    { orderDiscountIdr: discountIdr },
  );
  await q.run(
    `UPDATE hub_orders
        SET subtotal_idr=?, discount_idr=?, net_sales_idr=?, service_idr=?, tax_idr=?, grand_total_idr=?,
            version=version+1, updated_at_ms=?
      WHERE id=? AND version=?`,
    calc.subtotalIdr, calc.discountIdr, calc.netSalesIdr, calc.serviceIdr, calc.taxIdr, calc.grandTotalIdr,
    nowMs, order.id, order.version,
  );
  return calc;
}

async function loadOrder(q, s, orderId) {
  const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
  require(order, 'NOT_FOUND', 404);
  const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', orderId);
  const historicalCatalog=(await getCatalogSnapshot(q,s,order.catalog_version)).catalog;
  const tickets = await q.all('SELECT * FROM hub_kitchen_tickets WHERE order_id=? ORDER BY created_at_ms ASC, id ASC', orderId);
  const payments = await q.all('SELECT * FROM hub_payments WHERE order_id=? ORDER BY at_ms ASC', orderId);
  const customerLink = await q.get('SELECT session_id FROM hub_customer_orders WHERE order_id=?',orderId);
  const receipt = await q.get('SELECT * FROM hub_receipts WHERE order_id=?', orderId);
  return {
    id: order.id,
    orderCode: order.order_code,
    customerSessionId: customerLink?.session_id ?? null,
    orderType: order.order_type,
    tableId: order.table_id,
    ownerUserId: order.owner_user_id,
    status: order.status,
    version: order.version,
    catalogVersion: order.catalog_version,
    financialVersion: order.financial_version,
    policySnapshot: JSON.parse(order.policy_snapshot_json),
    totals: {
      subtotalIdr: order.subtotal_idr,
      discountIdr: order.discount_idr,
      netSalesIdr: order.net_sales_idr,
      serviceIdr: order.service_idr,
      taxIdr: order.tax_idr,
      grandTotalIdr: order.grand_total_idr,
    },
    items: items.map(i => ({
      id: i.id,
      itemId: i.item_id,
      name: i.name,
      sku:historicalCatalog.items.find(item=>item.id===i.item_id)?.sku??'',
      station: i.station,
      qty: i.qty,
      unitPriceIdr: i.unit_price_idr,
      modifierIdr: i.modifier_idr,
      variantId: i.variant_id,
      variantName:historicalCatalog.variants.find(v=>v.id===i.variant_id)?.name??null,
      optionIds: JSON.parse(i.option_ids_json),
      optionNames:JSON.parse(i.option_ids_json).map(id=>historicalCatalog.options.find(o=>o.id===id)?.name??id),
      grossLineIdr: i.gross_line_idr,
      kitchenStatus: i.kitchen_status,
      ticketId: i.ticket_id,
    })),
    tickets: tickets.map(t => ({ id: t.id, station: t.station, status: t.status, createdAt: t.created_at_ms, startedAt: t.started_at_ms, readyAt: t.ready_at_ms })),
    payments: payments.map(p => ({ id: p.id, method: p.method, amountIdr: p.amount_idr, changeIdr: p.change_idr, shiftId: p.shift_id, at: p.at_ms })),
    receipt: receipt ? { id: receipt.id, receiptNumber: receipt.receipt_number, snapshot: JSON.parse(receipt.snapshot_json), issuedAt: receipt.issued_at_ms } : null,
  };
}

export function createOperations(now, audit) {
  return {
    async saveTable(q, s, input) {
      canManage(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const id = text(input.id, 64);
      const name = text(input.name, 64);
      const area = text(input.area ?? 'Main', 64);
      const capacity = safeInt(input.capacity, 1, 50);
      await q.run(
        `INSERT INTO hub_tables VALUES(?,?,?,?,?,?,'AVAILABLE')
         ON CONFLICT(tenant_id,outlet_id,id) DO UPDATE SET name=excluded.name,area=excluded.area,capacity=excluded.capacity`,
        ...scope(s), id, name, area, capacity,
      );
      await audit(q, s, 'TABLE_CONFIGURED', `${s.outletId}:${id}`);
      return { id, name, area, capacity, status: 'AVAILABLE' };
    },

    async listTables(q, s) {
      canOrder(s);
      return q.all('SELECT id,name,area,capacity,status FROM hub_tables WHERE tenant_id=? AND outlet_id=? ORDER BY id', ...scope(s));
    },

    async openShift(q, s, input) {
      canCashier(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'SHIFT_OPEN', input.commandId, { openingFloatIdr: input.openingFloatIdr }, async () => {
        const openingFloat = safeInt(input.openingFloatIdr, 0, 10_000_000_000);
        const existing = await q.get("SELECT id FROM hub_shifts WHERE tenant_id=? AND outlet_id=? AND status='OPEN'", ...scope(s));
        require(!existing, 'SHIFT_ALREADY_OPEN', 409);
        const id = randomUUID();
        const at = now();
        await q.run(
          "INSERT INTO hub_shifts(id,tenant_id,outlet_id,operator_id,status,opening_float_idr,opened_at_ms) VALUES(?,?,?,?,'OPEN',?,?)",
          id, ...scope(s), s.userId, openingFloat, at,
        );
        await audit(q, s, 'SHIFT_OPENED', id);
        return { shiftId: id, status: 'OPEN', operatorId: s.userId, openingFloatIdr: openingFloat, openedAt: at };
      });
    },

    async cashMovement(q, s, shiftId, input) {
      canCashier(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'CASH_MOVEMENT', input.commandId, { shiftId, kind: input.kind, amountIdr: input.amountIdr, reason: input.reason }, async () => {
        const sh = await q.get('SELECT * FROM hub_shifts WHERE id=? AND tenant_id=? AND outlet_id=?', shiftId, ...scope(s));
        require(sh, 'NOT_FOUND', 404);
        require(sh.status === 'OPEN', 'CLOSED_SHIFT_IMMUTABLE', 409);
        require(['CASH_IN', 'CASH_OUT'].includes(input.kind), 'INVALID_CASH_MOVEMENT');
        const amount = safeInt(input.amountIdr, 1, 10_000_000_000);
        const reason = text(input.reason, 200);
        const id = randomUUID();
        await q.run('INSERT INTO hub_cash_movements VALUES(?,?,?,?,?,?,?,?,?)', id, ...scope(s), shiftId, input.kind, amount, reason, s.userId, now());
        await audit(q, s, 'CASH_MOVEMENT_RECORDED', `${shiftId}:${input.kind}:${amount}`);
        return { movementId: id, shiftId, kind: input.kind, amountIdr: amount, reason };
      });
    },

    async handoverShift(q, s, shiftId, input) {
      canManage(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const nextOperatorId = text(input.nextOperatorId, 64);
      const sh = await q.get('SELECT * FROM hub_shifts WHERE id=? AND tenant_id=? AND outlet_id=?', shiftId, ...scope(s));
      require(sh, 'NOT_FOUND', 404);
      require(sh.status === 'OPEN', 'CLOSED_SHIFT_IMMUTABLE', 409);
      const targetUser = await q.get('SELECT id FROM auth_users WHERE tenant_id=? AND id=?', s.tenantId, nextOperatorId);
      require(targetUser, 'OPERATOR_NOT_FOUND', 404);
      await q.run('UPDATE hub_shifts SET operator_id=? WHERE id=? AND status=?', nextOperatorId, shiftId, 'OPEN');
      await audit(q, s, 'SHIFT_HANDOVER', `${shiftId}:${sh.operator_id}->${nextOperatorId}`);
      return { shiftId, previousOperatorId: sh.operator_id, operatorId: nextOperatorId };
    },

    async closeShift(q, s, shiftId, input) {
      canCashier(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'SHIFT_CLOSE', input.commandId, { shiftId, actualCashIdr: input.actualCashIdr, varianceReason: input.varianceReason ?? null }, async () => {
        const sh = await q.get('SELECT * FROM hub_shifts WHERE id=? AND tenant_id=? AND outlet_id=?', shiftId, ...scope(s));
        require(sh, 'NOT_FOUND', 404);
        require(sh.status === 'OPEN', 'CLOSED_SHIFT_IMMUTABLE', 409);
        const actual = safeInt(input.actualCashIdr, 0, 10_000_000_000);
        const cashPay = await q.get("SELECT COALESCE(SUM(amount_idr - change_idr),0) AS net_cash FROM hub_payments WHERE tenant_id=? AND outlet_id=? AND shift_id=? AND method='CASH'", ...scope(s), shiftId);
        const cashRef = await q.get("SELECT COALESCE(SUM(amount_idr),0) AS cash_ref FROM hub_refunds WHERE tenant_id=? AND outlet_id=? AND shift_id=? AND method='CASH'", ...scope(s), shiftId);
        const moves = await q.get(
          `SELECT COALESCE(SUM(CASE WHEN kind='CASH_IN' THEN amount_idr ELSE 0 END),0) AS cash_in,
                  COALESCE(SUM(CASE WHEN kind='CASH_OUT' THEN amount_idr ELSE 0 END),0) AS cash_out
             FROM hub_cash_movements WHERE tenant_id=? AND outlet_id=? AND shift_id=?`,
          ...scope(s), shiftId,
        );
        const expected = Number(sh.opening_float_idr) + Number(cashPay.net_cash) - Number(cashRef.cash_ref) + Number(moves.cash_in) - Number(moves.cash_out);
        const variance = actual - expected;
        let reason = null;
        if (variance !== 0) {
          reason = text(input.varianceReason, 200);
          require(reason.length >= 5, 'VARIANCE_REASON_REQUIRED');
        }
        const at = now();
        await q.run(
          "UPDATE hub_shifts SET status='CLOSED', expected_cash_idr=?, actual_cash_idr=?, variance_idr=?, variance_reason=?, closed_at_ms=? WHERE id=? AND status='OPEN'",
          expected, actual, variance, reason, at, shiftId,
        );
        await audit(q, s, 'SHIFT_CLOSED', `${shiftId}:var=${variance}`);
        return { shiftId, status: 'CLOSED', expectedCashIdr: expected, actualCashIdr: actual, varianceIdr: variance, varianceReason: reason, closedAt: at };
      });
    },

    async readCustomerSession(q,s) {
      canOrder(s); return customerView(await activeCustomer(q,s));
    },
    async updateCustomerSession(q,s,input) {
      canOrder(s);
      return withIdempotency(q,s,now,'CUSTOMER_SESSION_UPDATE',text(input.commandId,128),{actor:actorKey(s),input},async()=>{
      const current=await activeCustomer(q,s);
      const expected=input.expectedSessionId ?? null;
      require((current?.id ?? null)===expected,'STALE_CUSTOMER_SESSION',409);
      const tableId=text(input.tableId ?? current?.table_id,64);
      await verifyTable(q,s,tableId);
      const customerName=text(input.customerName ?? current?.customer_name ?? '',100,true);
      const at=now();
      if(!current || input.startNewSession || current.table_id!==tableId){
        if(current) await q.run('UPDATE hub_customer_sessions SET active=0,updated_ms=? WHERE id=?',at,current.id);
        const id=randomUUID();
        await q.run('INSERT INTO hub_customer_sessions VALUES(?,?,?,?,?,?,?,?,1)',id,...scope(s),actorKey(s),tableId,customerName,at,at);
      }else await q.run('UPDATE hub_customer_sessions SET customer_name=?,updated_ms=? WHERE id=?',customerName,at,current.id);
      await audit(q,s,'CUSTOMER_SESSION_CHANGED',tableId);
      return customerView(await activeCustomer(q,s));
      });
    },
    async listWorkspaceRecords(q,s,kind) {
      if(kind==='HELD') canCashier(s); else canOrder(s);
      const rows=await q.all("SELECT body FROM hub_workspace_records WHERE tenant_id=? AND outlet_id=? AND kind=? AND (status='OPEN' OR (status='RECALLED' AND actor_key=?)) ORDER BY created_ms DESC,id DESC LIMIT 200",...scope(s),kind,actorKey(s));
      return rows.map(r=>JSON.parse(r.body));
    },
    async createServiceRequest(q,s,input) {
      canOrder(s);
      const table=await verifyTable(q,s,text(input.tableId,64));
      if(input.customerSessionId) {
        const customer=await activeCustomer(q,s,input.customerSessionId);
        require(customer.table_id===table.id,'STALE_CUSTOMER_SESSION',409);
      }
      let order=null;
      if(input.orderId){
        order=await q.get('SELECT * FROM hub_orders WHERE tenant_id=? AND outlet_id=? AND table_id=? AND id=?',...scope(s),table.id,input.orderId);
        require(order,'ORDER_NOT_FOUND',404);
        if(input.customerSessionId){
          const linked=await q.get('SELECT session_id FROM hub_customer_orders WHERE order_id=?',order.id);
          require(linked?.session_id===input.customerSessionId,'STALE_CUSTOMER_SESSION',409);
        }
      }
      return withIdempotency(q,s,now,'WORKSPACE_SERVICE_CREATE',text(input.commandId,128),{actor:actorKey(s),input},async()=>{
        const at=now(), id=randomUUID();
        const record={id,tableId:table.id,tableName:table.name,orderId:order?.id??null,orderCode:order?.order_code??null,kind:'ASSISTANCE',note:text(input.note??'',200,true),status:'OPEN',createdAt:at,resolvedAt:null};
        await q.run('INSERT INTO hub_workspace_records VALUES(?,?,?,?,?,?,?,?,?)',id,...scope(s),actorKey(s),'SERVICE','OPEN',JSON.stringify(record),at,at);
        await audit(q,s,'SERVICE_REQUEST_CREATED',id);
        return record;
      });
    },
    async holdWorkspaceCart(q,s,input) {
      canCashier(s);
      if(input.tableId) await verifyTable(q,s,text(input.tableId,64));
      return withIdempotency(q,s,now,'WORKSPACE_HELD_CREATE',text(input.commandId,128),{actor:actorKey(s),input},async()=>{
        const quote=await this.quoteOrder(q,s,input);
        const at=now(),id=input.heldCartId?text(input.heldCartId,64):randomUUID();
        if(input.heldCartId){const row=await q.get('SELECT * FROM hub_workspace_records WHERE tenant_id=? AND outlet_id=? AND id=? AND kind=\'HELD\'',...scope(s),id);require(row?.status==='RECALLED'&&row.actor_key===actorKey(s),'HELD_CART_NOT_CLAIMED',409);}
        const record={id,label:text(input.label,100),tableId:input.tableId??null,note:text(input.note??'',200,true),selections:input.items,quote,createdAt:at};
        if(input.heldCartId) await q.run("UPDATE hub_workspace_records SET status='OPEN',body=?,updated_ms=? WHERE id=?",JSON.stringify(record),at,id);
        else await q.run('INSERT INTO hub_workspace_records VALUES(?,?,?,?,?,?,?,?,?)',id,...scope(s),actorKey(s),'HELD','OPEN',JSON.stringify(record),at,at);
        await audit(q,s,'CART_HELD',id);
        return record;
      });
    },
    async finishWorkspaceRecord(q,s,input,kind,action) {
      if(kind==='HELD') canCashier(s); else canOrder(s);
      return withIdempotency(q,s,now,'WORKSPACE_'+action,text(input.commandId,128),{actor:actorKey(s),input},async()=>{
        const row=await q.get('SELECT * FROM hub_workspace_records WHERE tenant_id=? AND outlet_id=? AND id=? AND kind=?',...scope(s),input.id,kind);
        require(row,'WORKSPACE_RECORD_NOT_FOUND',404);
        const claimed=kind==='HELD'&&row.status==='RECALLED'&&row.actor_key===actorKey(s);
        if(claimed&&action==='RECALLED') return JSON.parse(row.body);
        require(row.status==='OPEN'||(claimed&&action==='DISCARDED'),'WORKSPACE_RECORD_ALREADY_HANDLED',409);
        const at=now(),record=JSON.parse(row.body);
        if(kind==='SERVICE'){record.status='RESOLVED';record.resolvedAt=at;}
        await q.run('UPDATE hub_workspace_records SET status=?,body=?,updated_ms=?,actor_key=? WHERE id=?',action,JSON.stringify(record),at,action==='RECALLED'?actorKey(s):row.actor_key,row.id);
        await audit(q,s,'WORKSPACE_'+action,row.id);
        return record;
      });
    },

    async quoteOrder(q, s, input) {
      canOrder(s);
      require(Array.isArray(input.items) && input.items.length > 0 && input.items.length <= 100, 'INVALID_ORDER_LINES');
      const { version, catalog } = await getCatalogSnapshot(q, s);
      require(input.expectedCatalogVersion === version, 'STALE_CATALOG_VERSION', 409);
      const policy = await activeFinancialPolicy(q, s.tenantId, s.outletId, now());
      require(policy, 'FINANCIAL_POLICY_NOT_ACTIVE', 409);
      const items = input.items.map(item => priceOrderItem(catalog, item));
      const totals = calculateFinancials(items.map(i => ({ itemId: i.itemId, qty: i.qty, unitPrice: i.unitPriceIdr, modifier: i.modifierIdr })), policy);
      return { items, totals, catalogVersion: version };
    },

    async createOrder(q, s, input) {
      canOrder(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'ORDER_CREATE', input.commandId, { orderType: input.orderType, tableId: input.tableId ?? null, items: input.items, ...(input.customerSessionId ? {customerSessionId:input.customerSessionId}: {}), ...(input.expectedFinancialVersion!==undefined?{expectedFinancialVersion:input.expectedFinancialVersion,expectedCatalogVersion:input.expectedCatalogVersion}: {}), ...(input.heldCartId?{heldCartId:input.heldCartId,actor:actorKey(s)}:{}) }, async () => {
        require(['DINE_IN', 'TAKEAWAY'].includes(input.orderType), 'INVALID_ORDER_TYPE');
        require(Array.isArray(input.items) && input.items.length > 0 && input.items.length <= 100, 'INVALID_ORDER_LINES');
        const at = now();
        const policy = await activeFinancialPolicy(q, s.tenantId, s.outletId, at);
        require(policy, 'FINANCIAL_POLICY_NOT_ACTIVE', 409);
        if(input.expectedFinancialVersion!==undefined) require(input.expectedFinancialVersion===policy.version,'STALE_FINANCIAL_VERSION',409);
        const { version: catVersion, catalog } = await getCatalogSnapshot(q, s);
        if (input.expectedCatalogVersion !== undefined) {
          require(input.expectedCatalogVersion === catVersion, 'STALE_CATALOG_VERSION', 409);
        }

        let tableId = null;
        if (input.orderType === 'DINE_IN') {
          tableId = text(input.tableId, 64);
          const tbl = await q.get('SELECT * FROM hub_tables WHERE tenant_id=? AND outlet_id=? AND id=?', ...scope(s), tableId);
          require(tbl, 'TABLE_NOT_FOUND', 404);
        }

        if(input.heldCartId){canCashier(s);const held=await q.get("SELECT * FROM hub_workspace_records WHERE tenant_id=? AND outlet_id=? AND id=? AND kind='HELD'",...scope(s),input.heldCartId);require(held?.status==='RECALLED'&&held.actor_key===actorKey(s),'HELD_CART_NOT_CLAIMED',409);}
        if(input.customerSessionId){const customer=await activeCustomer(q,s,input.customerSessionId);require(customer.table_id===tableId,'STALE_CUSTOMER_SESSION',409);}
        const pricedItems = input.items.map(item => priceOrderItem(catalog, item));
        const calc = calculateFinancials(
          pricedItems.map(i => ({ itemId: i.itemId, qty: i.qty, unitPrice: i.unitPriceIdr, modifier: i.modifierIdr })),
          policy,
        );

        const orderId = randomUUID();
        const countRow = await q.get('SELECT COUNT(*) AS n FROM hub_orders WHERE tenant_id=? AND outlet_id=?', ...scope(s));
        const orderCode = `ORD-${String(Number(countRow.n) + 1).padStart(4, '0')}`;
        await q.run(
          `INSERT INTO hub_orders VALUES(?,?,?,?,?,?,?,'OPEN',1,?,?,?,?,?,?,?,?,?,?,?)`,
          orderId, ...scope(s), orderCode, input.orderType, tableId, s.userId,
          catVersion, policy.version, JSON.stringify(calc.policySnapshot),
          calc.subtotalIdr, calc.discountIdr, calc.netSalesIdr, calc.serviceIdr, calc.taxIdr, calc.grandTotalIdr,
          at, at,
        );
        if(input.customerSessionId) await q.run('INSERT INTO hub_customer_orders VALUES(?,?)',orderId,input.customerSessionId);
        for (const item of pricedItems) {
          await q.run(
            "INSERT INTO hub_order_items VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'PENDING',NULL)",
            randomUUID(), ...scope(s), orderId, item.itemId, item.name, item.station,
            item.qty, item.unitPriceIdr, item.modifierIdr, item.variantId, JSON.stringify(item.optionIds), item.grossLineIdr,
          );
        }
        if (tableId) {
          await q.run("UPDATE hub_tables SET status='OCCUPIED' WHERE tenant_id=? AND outlet_id=? AND id=?", ...scope(s), tableId);
        }
        if(input.heldCartId){await q.run("UPDATE hub_workspace_records SET status='COMMITTED',updated_ms=? WHERE id=?",at,input.heldCartId);await audit(q,s,'HELD_CART_COMMITTED',input.heldCartId);}
        await audit(q, s, 'ORDER_CREATED', orderId);
        return loadOrder(q, s, orderId);
      });
    },

    async readOrder(q, s, orderId) {
      canOrder(s);
      return loadOrder(q, s, orderId);
    },

    async listOrders(q, s, { status = null, tableId = null, details = false } = {}) {
      canOrder(s);
      let sql = 'SELECT id,order_code,order_type,table_id,owner_user_id,status,version,grand_total_idr,created_at_ms,updated_at_ms FROM hub_orders WHERE tenant_id=? AND outlet_id=?';
      const args = [...scope(s)];
      if (status) { sql += ' AND status=?'; args.push(status); }
      if (tableId) { sql += ' AND table_id=?'; args.push(tableId); }
      sql += ' ORDER BY created_at_ms DESC, id DESC LIMIT 200';
      const rows = await q.all(sql, ...args);
      if (!details) return rows;
      return Promise.all(rows.map(async row => ({ ...row, detail: await loadOrder(q, s, row.id) })));
    },

    async listShifts(q, s, { status = null } = {}) {
      canCashier(s);
      let sql = 'SELECT id,operator_id,status,opening_float_idr,expected_cash_idr,actual_cash_idr,variance_idr,opened_at_ms,closed_at_ms FROM hub_shifts WHERE tenant_id=? AND outlet_id=?';
      const args = [...scope(s)];
      if (status) { sql += ' AND status=?'; args.push(status); }
      sql += ' ORDER BY opened_at_ms DESC LIMIT 100';
      return q.all(sql, ...args);
    },

    async listApprovals(q, s, { status = null } = {}) {
      canManage(s);
      let sql = 'SELECT id,order_id,kind,requested_by,amount_idr,reason,status,decided_by,decided_at_ms,created_at_ms FROM hub_approvals WHERE tenant_id=? AND outlet_id=?';
      const args = [...scope(s)];
      if (status) { sql += ' AND status=?'; args.push(status); }
      sql += ' ORDER BY created_at_ms DESC LIMIT 100';
      return q.all(sql, ...args);
    },

    async listReceipts(q, s) {
      canCashier(s);
      const rows = await q.all('SELECT id,order_id,receipt_number,issued_by,issued_at_ms FROM hub_receipts WHERE tenant_id=? AND outlet_id=? ORDER BY issued_at_ms DESC LIMIT 200', ...scope(s));
      return rows.map(r => ({ id: r.id, orderId: r.order_id, receiptNumber: r.receipt_number, issuedBy: r.issued_by, issuedAt: r.issued_at_ms }));
    },

    async readReceipt(q, s, orderId) {
      canCashier(s);
      const r = await q.get('SELECT * FROM hub_receipts WHERE tenant_id=? AND outlet_id=? AND order_id=?', ...scope(s), orderId);
      require(r, 'NOT_FOUND', 404);
      return { id: r.id, orderId: r.order_id, receiptNumber: r.receipt_number, snapshot: JSON.parse(r.snapshot_json), issuedBy: r.issued_by, issuedAt: r.issued_at_ms };
    },

    async addOrderItems(q, s, orderId, input) {
      canOrder(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'ORDER_ADD_ITEMS', input.commandId, { orderId, expectedVersion: input.expectedVersion, items: input.items }, async () => {
        const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
        require(order, 'NOT_FOUND', 404);
        require(!['PAID', 'VOIDED'].includes(order.status), 'ORDER_LOCKED', 409);
        require(safeInt(input.expectedVersion, 1) === order.version, 'VERSION_CONFLICT', 409);
        require(Array.isArray(input.items) && input.items.length > 0, 'INVALID_ORDER_LINES');
        const { catalog } = await getCatalogSnapshot(q, s, order.catalog_version);
        const pricedItems = input.items.map(item => priceOrderItem(catalog, item));
        for (const item of pricedItems) {
          await q.run(
            "INSERT INTO hub_order_items VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'PENDING',NULL)",
            randomUUID(), ...scope(s), orderId, item.itemId, item.name, item.station,
            item.qty, item.unitPriceIdr, item.modifierIdr, item.variantId, JSON.stringify(item.optionIds), item.grossLineIdr,
          );
        }
        const policy = JSON.parse(order.policy_snapshot_json);
        await recalculateOrder(q, order, policy, order.discount_idr, now());
        await audit(q, s, 'ORDER_ITEMS_ADDED', orderId);
        return loadOrder(q, s, orderId);
      });
    },

    async holdOrRecallOrder(q, s, orderId, hold) {
      canOrder(s);
      const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
      require(order, 'NOT_FOUND', 404);
      if (hold) {
        require(order.status === 'OPEN', 'INVALID_ORDER_TRANSITION', 409);
        await q.run("UPDATE hub_orders SET status='HELD', version=version+1, updated_at_ms=? WHERE id=?", now(), orderId);
        await audit(q, s, 'ORDER_HELD', orderId);
      } else {
        require(order.status === 'HELD', 'INVALID_ORDER_TRANSITION', 409);
        await q.run("UPDATE hub_orders SET status='OPEN', version=version+1, updated_at_ms=? WHERE id=?", now(), orderId);
        await audit(q, s, 'ORDER_RECALLED', orderId);
      }
      return loadOrder(q, s, orderId);
    },

    async sendToKitchen(q, s, orderId, input = {}) {
      canOrder(s);
      return withIdempotency(q, s, now, 'ORDER_SEND_KITCHEN', input.commandId, { orderId }, async () => {
        const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
        require(order, 'NOT_FOUND', 404);
        require(['OPEN', 'IN_KITCHEN', 'SERVED'].includes(order.status), 'INVALID_ORDER_TRANSITION', 409);
        const pending = await q.all("SELECT * FROM hub_order_items WHERE order_id=? AND kitchen_status='PENDING'", orderId);
        require(pending.length > 0, 'NO_PENDING_KITCHEN_ITEMS', 409);
        const stations = new Map();
        for (const item of pending) {
          if (!stations.has(item.station)) stations.set(item.station, []);
          stations.get(item.station).push(item);
        }
        const at = now();
        for (const [station, stationItems] of stations.entries()) {
          const ticketId = randomUUID();
          await q.run("INSERT INTO hub_kitchen_tickets VALUES(?,?,?,?,?,'QUEUED',?,NULL,NULL)", ticketId, ...scope(s), orderId, station, at);
          for (const item of stationItems) {
            await q.run("UPDATE hub_order_items SET kitchen_status='QUEUED', ticket_id=? WHERE id=?", ticketId, item.id);
          }
        }
        await q.run("UPDATE hub_orders SET status='IN_KITCHEN', version=version+1, updated_at_ms=? WHERE id=?", at, orderId);
        await audit(q, s, 'ORDER_SENT_TO_KITCHEN', orderId);
        return loadOrder(q, s, orderId);
      });
    },

    async listKitchenTickets(q, s, station = null) {
      canKitchen(s);
      const rows = station
        ? await q.all('SELECT * FROM hub_kitchen_tickets WHERE tenant_id=? AND outlet_id=? AND station=? ORDER BY created_at_ms ASC', ...scope(s), station)
        : await q.all('SELECT * FROM hub_kitchen_tickets WHERE tenant_id=? AND outlet_id=? ORDER BY created_at_ms ASC', ...scope(s));
      const out = [];
      for (const t of rows) {
        const items = await q.all('SELECT id,item_id,name,qty,kitchen_status FROM hub_order_items WHERE ticket_id=?', t.id);
        out.push({ id: t.id, orderId: t.order_id, station: t.station, status: t.status, createdAt: t.created_at_ms, startedAt: t.started_at_ms, readyAt: t.ready_at_ms, items });
      }
      return out;
    },

    async startKitchenTicket(q, s, ticketId) {
      canKitchen(s);
      const t = await q.get('SELECT * FROM hub_kitchen_tickets WHERE id=? AND tenant_id=? AND outlet_id=?', ticketId, ...scope(s));
      require(t, 'NOT_FOUND', 404);
      require(t.status === 'QUEUED', 'INVALID_TICKET_TRANSITION', 409);
      await q.run("UPDATE hub_kitchen_tickets SET status='PREPARING', started_at_ms=? WHERE id=?", now(), ticketId);
      await audit(q, s, 'KITCHEN_TICKET_STARTED', ticketId);
      return { ticketId, status: 'PREPARING' };
    },

    async markTicketItemReady(q, s, ticketId, itemId) {
      canKitchen(s);
      const t = await q.get('SELECT * FROM hub_kitchen_tickets WHERE id=? AND tenant_id=? AND outlet_id=?', ticketId, ...scope(s));
      require(t, 'NOT_FOUND', 404);
      require(['QUEUED', 'PREPARING'].includes(t.status), 'INVALID_TICKET_TRANSITION', 409);
      const item = await q.get('SELECT * FROM hub_order_items WHERE id=? AND ticket_id=?', itemId, ticketId);
      require(item, 'NOT_FOUND', 404);
      await q.run("UPDATE hub_order_items SET kitchen_status='READY' WHERE id=?", itemId);
      return { ticketId, itemId, kitchenStatus: 'READY' };
    },

    async completeKitchenTicket(q, s, ticketId) {
      canKitchen(s);
      const t = await q.get('SELECT * FROM hub_kitchen_tickets WHERE id=? AND tenant_id=? AND outlet_id=?', ticketId, ...scope(s));
      require(t, 'NOT_FOUND', 404);
      require(t.status === 'PREPARING', 'INVALID_TICKET_TRANSITION', 409);
      const notReady = await q.get("SELECT COUNT(*) AS n FROM hub_order_items WHERE ticket_id=? AND kitchen_status<>'READY'", ticketId);
      require(Number(notReady.n) === 0, 'KITCHEN_ITEMS_INCOMPLETE', 409);
      const at = now();
      await q.run("UPDATE hub_kitchen_tickets SET status='READY', ready_at_ms=? WHERE id=?", at, ticketId);
      const remaining = await q.get("SELECT COUNT(*) AS n FROM hub_kitchen_tickets WHERE order_id=? AND status NOT IN ('READY','SERVED')", t.order_id);
      if (Number(remaining.n) === 0) {
        await q.run("UPDATE hub_orders SET status='READY_TO_SERVE', version=version+1, updated_at_ms=? WHERE id=? AND status='IN_KITCHEN'", at, t.order_id);
      }
      await audit(q, s, 'KITCHEN_TICKET_COMPLETED', ticketId);
      return { ticketId, status: 'READY', orderId: t.order_id };
    },

    async serveOrder(q, s, orderId) {
      canOrder(s);
      const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
      require(order, 'NOT_FOUND', 404);
      require(order.status === 'READY_TO_SERVE', 'ORDER_NOT_READY_TO_SERVE', 409);
      const at = now();
      await q.run("UPDATE hub_kitchen_tickets SET status='SERVED' WHERE order_id=? AND status='READY'", orderId);
      await q.run("UPDATE hub_orders SET status='SERVED', version=version+1, updated_at_ms=? WHERE id=?", at, orderId);
      await audit(q, s, 'ORDER_SERVED', orderId);
      return loadOrder(q, s, orderId);
    },

    async requestBill(q, s, orderId, input = {}) {
      canOrder(s);
      const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
      require(order, 'NOT_FOUND', 404);
      require(['OPEN', 'SERVED', 'READY_TO_SERVE', 'BILL_REQUESTED'].includes(order.status), 'INVALID_ORDER_TRANSITION', 409);
      if (order.status !== 'BILL_REQUESTED') {
        await q.run("UPDATE hub_orders SET status='BILL_REQUESTED', version=version+1, updated_at_ms=? WHERE id=?", now(), orderId);
        if (order.table_id) {
          await q.run("UPDATE hub_tables SET status='BILL_REQUESTED' WHERE tenant_id=? AND outlet_id=? AND id=?", ...scope(s), order.table_id);
        }
        await audit(q, s, 'BILL_REQUESTED', orderId);
      }
      return loadOrder(q, s, orderId);
    },

    async requestApproval(q, s, orderId, input) {
      canOrder(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      require(['DISCOUNT', 'VOID', 'REFUND'].includes(input.kind), 'INVALID_APPROVAL_KIND');
      const reason = text(input.reason, 200);
      const amount = safeInt(input.amountIdr ?? 0, 0, 10_000_000_000);
      if (input.kind === 'DISCOUNT' || input.kind === 'REFUND') require(amount > 0, 'INVALID_NUMBER');
      const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
      require(order, 'NOT_FOUND', 404);
      if (input.kind === 'REFUND') require(order.status === 'PAID', 'ORDER_NOT_PAID', 409);
      else require(!['PAID', 'VOIDED'].includes(order.status), 'ORDER_LOCKED', 409);
      const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', orderId);
      const snapHash = orderSnapshotHash(order, items);
      const id = randomUUID();
      await q.run(
        "INSERT INTO hub_approvals VALUES(?,?,?,?,?,?,?,?,?,'PENDING',NULL,NULL,?)",
        id, ...scope(s), orderId, input.kind, s.userId, amount, reason, snapHash, now(),
      );
      await audit(q, s, 'APPROVAL_REQUESTED', `${input.kind}:${orderId}:${id}`);
      return { approvalId: id, orderId, kind: input.kind, amountIdr: amount, snapshotHash: snapHash, status: 'PENDING' };
    },

    async decideApproval(q, s, approvalId, input) {
      canManage(s);
      require(input && typeof input === 'object' && !Array.isArray(input) && typeof input.approve === 'boolean', 'INVALID_FIELDS');
      const app = await q.get('SELECT * FROM hub_approvals WHERE id=? AND tenant_id=? AND outlet_id=?', approvalId, ...scope(s));
      require(app, 'NOT_FOUND', 404);
      require(app.status === 'PENDING', 'APPROVAL_ALREADY_DECIDED', 409);
      // Anti-self-approval guard
      require(app.requested_by !== s.userId, 'SELF_APPROVAL_DENIED', 403);
      const at = now();
      if (!input.approve) {
        await q.run("UPDATE hub_approvals SET status='REJECTED', decided_by=?, decided_at_ms=? WHERE id=?", s.userId, at, approvalId);
        await audit(q, s, 'APPROVAL_REJECTED', approvalId);
        return { approvalId, status: 'REJECTED' };
      }
      const order = await q.get('SELECT * FROM hub_orders WHERE id=?', app.order_id);
      const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', app.order_id);
      const currentHash = orderSnapshotHash(order, items);
      require(currentHash === app.snapshot_hash, 'STALE_APPROVAL_SNAPSHOT', 409);

      await q.run("UPDATE hub_approvals SET status='APPROVED', decided_by=?, decided_at_ms=? WHERE id=?", s.userId, at, approvalId);
      if (app.kind === 'DISCOUNT') {
        const policy = JSON.parse(order.policy_snapshot_json);
        await recalculateOrder(q, order, policy, app.amount_idr, at);
      } else if (app.kind === 'VOID') {
        require(!['PAID', 'VOIDED'].includes(order.status), 'ORDER_LOCKED', 409);
        await q.run("UPDATE hub_orders SET status='VOIDED', version=version+1, updated_at_ms=? WHERE id=?", at, order.id);
        if (order.table_id) {
          await q.run("UPDATE hub_tables SET status='AVAILABLE' WHERE tenant_id=? AND outlet_id=? AND id=?", ...scope(s), order.table_id);
        }
      }
      await audit(q, s, 'APPROVAL_APPROVED', `${app.kind}:${approvalId}`);
      return { approvalId, status: 'APPROVED', kind: app.kind, orderId: app.order_id };
    },

    async splitOrder(q, s, orderId, input) {
      canOrder(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      require(Array.isArray(input.itemIds) && input.itemIds.length > 0, 'INVALID_ORDER_LINES');
      const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
      require(order, 'NOT_FOUND', 404);
      require(!['PAID', 'VOIDED'].includes(order.status), 'ORDER_LOCKED', 409);
      const allItems = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', orderId);
      const moveSet = new Set(input.itemIds);
      const toMove = allItems.filter(i => moveSet.has(i.id));
      const remaining = allItems.filter(i => !moveSet.has(i.id));
      require(toMove.length === moveSet.size && remaining.length > 0, 'INVALID_SPLIT_SELECTION', 400);

      const policy = JSON.parse(order.policy_snapshot_json);
      const at = now();
      const childCalc = calculateFinancials(
        toMove.map(i => ({ itemId: i.item_id, qty: i.qty, unitPrice: i.unit_price_idr, modifier: i.modifier_idr })),
        policy,
      );
      const childId = randomUUID();
      const countRow = await q.get('SELECT COUNT(*) AS n FROM hub_orders WHERE tenant_id=? AND outlet_id=?', ...scope(s));
      const childCode = `ORD-${String(Number(countRow.n) + 1).padStart(4, '0')}`;
      await q.run(
        `INSERT INTO hub_orders VALUES(?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)`,
        childId, ...scope(s), childCode, order.order_type, order.table_id, s.userId, order.status,
        order.catalog_version, order.financial_version, order.policy_snapshot_json,
        childCalc.subtotalIdr, childCalc.discountIdr, childCalc.netSalesIdr, childCalc.serviceIdr, childCalc.taxIdr, childCalc.grandTotalIdr,
        at, at,
      );
      for (const item of toMove) {
        await q.run('UPDATE hub_order_items SET order_id=? WHERE id=?', childId, item.id);
      }
      await recalculateOrder(q, order, policy, 0, at);
      await audit(q, s, 'ORDER_SPLIT', `${orderId}->${childId}`);
      return { sourceOrder: await loadOrder(q, s, orderId), splitOrder: await loadOrder(q, s, childId) };
    },

    async mergeOrders(q, s, input) {
      canOrder(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const targetId = text(input.targetOrderId, 64);
      const sourceId = text(input.sourceOrderId, 64);
      require(targetId !== sourceId, 'INVALID_MERGE');
      const target = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', targetId, ...scope(s));
      const source = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', sourceId, ...scope(s));
      require(target && source, 'NOT_FOUND', 404);
      require(!['PAID', 'VOIDED'].includes(target.status) && !['PAID', 'VOIDED'].includes(source.status), 'ORDER_LOCKED', 409);
      const at = now();
      await q.run('UPDATE hub_order_items SET order_id=? WHERE order_id=?', targetId, sourceId);
      await q.run("UPDATE hub_orders SET status='VOIDED', version=version+1, updated_at_ms=? WHERE id=?", at, sourceId);
      const policy = JSON.parse(target.policy_snapshot_json);
      await recalculateOrder(q, target, policy, target.discount_idr, at);
      await audit(q, s, 'ORDERS_MERGED', `${sourceId}->${targetId}`);
      return loadOrder(q, s, targetId);
    },

    async settlePayment(q, s, orderId, input) {
      canCashier(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'ORDER_PAY', input.commandId, { orderId, tenders: input.tenders }, async () => {
        const shift = await q.get("SELECT * FROM hub_shifts WHERE tenant_id=? AND outlet_id=? AND status='OPEN'", ...scope(s));
        require(shift, 'OPEN_SHIFT_REQUIRED', 409);
        const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
        require(order, 'NOT_FOUND', 404);
        require(!['PAID', 'VOIDED'].includes(order.status), 'ORDER_LOCKED', 409);
        require(Array.isArray(input.tenders) && input.tenders.length > 0 && input.tenders.length <= 4, 'INVALID_TENDERS');

        let totalTendered = 0;
        let cashTendered = 0;
        const normalized = [];
        for (const t of input.tenders) {
          require(t && TENDER_METHODS.has(t.method), 'INVALID_TENDER_METHOD');
          const amt = safeInt(t.amountIdr, 1, 10_000_000_000);
          totalTendered += amt;
          safeInt(totalTendered);
          if (t.method === 'CASH') cashTendered += amt;
          normalized.push({ method: t.method, amountIdr: amt });
        }
        const due = order.grand_total_idr;
        require(totalTendered >= due, 'UNDERPAYMENT', 400);
        const changeIdr = totalTendered - due;
        // Overpayment change can only come from CASH tender, never non-cash tenders.
        require(changeIdr <= cashTendered, 'NON_CASH_OVERPAYMENT', 400);

        const at = now();
        let remainingChange = changeIdr;
        const recordedPayments = [];
        for (const t of normalized) {
          const chg = t.method === 'CASH' ? Math.min(remainingChange, t.amountIdr) : 0;
          remainingChange -= chg;
          const pid = randomUUID();
          await q.run(
            'INSERT INTO hub_payments VALUES(?,?,?,?,?,?,?,?,?,?)',
            pid, ...scope(s), orderId, shift.id, t.method, t.amountIdr, chg, s.userId, at,
          );
          recordedPayments.push({ id: pid, method: t.method, amountIdr: t.amountIdr, changeIdr: chg });
        }

        await q.run("UPDATE hub_orders SET status='PAID', version=version+1, updated_at_ms=? WHERE id=?", at, orderId);
        if (order.table_id) {
          const otherOpen = await q.get(
            "SELECT COUNT(*) AS n FROM hub_orders WHERE tenant_id=? AND outlet_id=? AND table_id=? AND status NOT IN ('PAID','VOIDED')",
            ...scope(s), order.table_id,
          );
          if (Number(otherOpen.n) === 0) {
            await q.run("UPDATE hub_tables SET status='AVAILABLE' WHERE tenant_id=? AND outlet_id=? AND id=?", ...scope(s), order.table_id);
          }
        }

        const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', orderId);
        const stockMovements = await applyOrderInventory(q, s, now, orderId, items, 'DEDUCT');

        const recCount = await q.get('SELECT COUNT(*) AS n FROM hub_receipts WHERE tenant_id=? AND outlet_id=?', ...scope(s));
        const receiptNumber = `RCP-${String(Number(recCount.n) + 1).padStart(5, '0')}`;
        const receiptSnapshot = {
          receiptNumber,
          orderId,
          orderCode: order.order_code,
          shiftId: shift.id,
          currency: 'IDR',
          totals: {
            subtotalIdr: order.subtotal_idr,
            discountIdr: order.discount_idr,
            netSalesIdr: order.net_sales_idr,
            serviceIdr: order.service_idr,
            taxIdr: order.tax_idr,
            grandTotalIdr: order.grand_total_idr,
          },
          payments: recordedPayments,
          totalTenderedIdr: totalTendered,
          changeIdr,
          items: items.map(i => ({ itemId: i.item_id, name: i.name, qty: i.qty, unitPriceIdr: i.unit_price_idr, modifierIdr: i.modifier_idr, grossLineIdr: i.gross_line_idr })),
          issuedAt: at,
        };
        const receiptId = randomUUID();
        await q.run(
          'INSERT INTO hub_receipts VALUES(?,?,?,?,?,?,?,?)',
          receiptId, ...scope(s), orderId, receiptNumber, JSON.stringify(receiptSnapshot), s.userId, at,
        );
        await audit(q, s, 'PAYMENT_SETTLED', `${orderId}:${receiptNumber}:${due}`);
        return {
          order: await loadOrder(q, s, orderId),
          receipt: { id: receiptId, receiptNumber, snapshot: receiptSnapshot },
          changeIdr,
          stockMovements,
        };
      });
    },

    async executeRefund(q, s, orderId, input) {
      canCashier(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      return withIdempotency(q, s, now, 'ORDER_REFUND', input.commandId, { orderId, approvalId: input.approvalId, method: input.method }, async () => {
        const shift = await q.get("SELECT * FROM hub_shifts WHERE tenant_id=? AND outlet_id=? AND status='OPEN'", ...scope(s));
        require(shift, 'OPEN_SHIFT_REQUIRED', 409);
        const order = await q.get('SELECT * FROM hub_orders WHERE id=? AND tenant_id=? AND outlet_id=?', orderId, ...scope(s));
        require(order, 'NOT_FOUND', 404);
        require(order.status === 'PAID', 'ORDER_NOT_PAID', 409);
        require(TENDER_METHODS.has(input.method), 'INVALID_TENDER_METHOD');
        const approvalId = text(input.approvalId, 64);
        const app = await q.get("SELECT * FROM hub_approvals WHERE id=? AND tenant_id=? AND outlet_id=? AND order_id=? AND kind='REFUND' AND status='APPROVED'", approvalId, ...scope(s), orderId);
        require(app, 'REFUND_APPROVAL_REQUIRED', 409);
        const already = await q.get('SELECT id FROM hub_refunds WHERE approval_id=?', approvalId);
        require(!already, 'REFUND_ALREADY_EXECUTED', 409);
        const prevRefunded = await q.get('SELECT COALESCE(SUM(amount_idr),0) AS total FROM hub_refunds WHERE order_id=?', orderId);
        require(Number(prevRefunded.total) + app.amount_idr <= order.grand_total_idr, 'REFUND_EXCEEDS_PAID', 409);

        const id = randomUUID();
        const at = now();
        await q.run(
          'INSERT INTO hub_refunds VALUES(?,?,?,?,?,?,?,?,?,?,?)',
          id, ...scope(s), orderId, shift.id, approvalId, input.method, app.amount_idr, app.reason, s.userId, at,
        );
        let stockMovements = [];
        if (input.reverseStock === true) {
          const items = await q.all('SELECT * FROM hub_order_items WHERE order_id=? ORDER BY id', orderId);
          stockMovements = await applyOrderInventory(q, s, now, orderId, items, 'REVERSE');
        }
        await audit(q, s, 'REFUND_EXECUTED', `${orderId}:${id}:${app.amount_idr}`);
        return { refundId: id, orderId, approvalId, amountIdr: app.amount_idr, method: input.method, stockMovements };
      });
    },
  };
}
