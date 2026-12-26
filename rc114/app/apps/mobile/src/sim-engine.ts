// Authoritative on-device SQLite simulation engine for TAVORA (CP11-CP25).
// Pure TypeScript with injected SQLite driver so it runs identically on expo-sqlite (Android) and node:sqlite (tests).
// Hardened with:
// - Non-destructive CP20 -> CP25 schema migration (preserves historical shifts, orders, payments, receipts, audit trails)
// - Authoritative KDS item-completion guard (completeKitchenTicket requires all items READY)
// - Closed-shift & payment SQLite immutability triggers
// - Customer session isolation (new customer on same table cannot view previous customer's orders/receipts)
// - Financial reporting semantics distinguishing Product Sales, Service Charges, Tax Collected, Gross Receipts, and Net Cash Movements
// - Standalone QA simulation only; never used in production builds.

import {
  SIM_RESTAURANT,
  SIM_TABLES,
  calculateOrderTotals,
  priceSelection,
  type CartSelectionInput,
  type OrderTotals,
  type PricedLine,
  type SimRole,
} from './sim-catalog.ts';

export interface SimSqlDriver {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T[]>;
  closeAsync?(): Promise<void>;
}

export type OrderStatus =
  | 'PENDING_CONFIRMATION'
  | 'IN_KITCHEN'
  | 'READY_TO_SERVE'
  | 'SERVED'
  | 'BILL_REQUESTED'
  | 'PAID'
  | 'CANCELLED';

export type OrderSource = 'CUSTOMER' | 'CASHIER' | 'WAITER';
export type TicketStatus = 'QUEUED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
export type ServiceRequestKind = 'ASSISTANCE' | 'BILL';
export type ServiceRequestStatus = 'OPEN' | 'RESOLVED';
export type ApprovalKind = 'VOID_ORDER' | 'DISCOUNT';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SimShift {
  id: string;
  shiftCode: string;
  shiftNumber: number;
  status: 'OPEN' | 'CLOSED';
  openingCash: number;
  cashSales: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number | null;
  closeReason: string | null;
  openedBy: SimRole;
  operatorName: string;
  closedBy: SimRole | null;
  openedAt: number;
  closedAt: number | null;
}

export interface SimOrderItem {
  id: string;
  orderId: string;
  itemId: string;
  sku: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  optionIds: string[];
  optionNames: string[];
  qty: number;
  unitPrice: number;
  modifierPrice: number;
  lineTotal: number;
  note: string;
  kitchenStatus: 'PENDING' | 'PREPARING' | 'READY';
}

export interface SimPayment {
  id: string;
  orderId: string;
  shiftId: string;
  receiptCode: string;
  method: 'CASH';
  amountDue: number;
  cashReceived: number;
  changeAmount: number;
  paidAt: number;
}

export interface SimOrder {
  id: string;
  orderCode: string;
  shiftId: string;
  source: OrderSource;
  tableId: string | null;
  tableName: string | null;
  customerName: string | null;
  customerSessionId: string | null;
  note: string;
  status: OrderStatus;
  totals: OrderTotals;
  items: SimOrderItem[];
  payment: SimPayment | null;
  cancelReason: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SimKitchenTicket {
  id: string;
  ticketCode: string;
  orderId: string;
  orderCode: string;
  tableId: string | null;
  tableName: string | null;
  status: TicketStatus;
  orderNote: string;
  items: SimOrderItem[];
  allItemsReady: boolean;
  readyItemCount: number;
  totalItemCount: number;
  createdAt: number;
  startedAt: number | null;
  readyAt: number | null;
}

export interface SimHeldCart {
  id: string;
  label: string;
  tableId: string | null;
  note: string;
  lines: PricedLine[];
  totals: OrderTotals;
  createdAt: number;
}

export interface SimServiceRequest {
  id: string;
  tableId: string;
  tableName: string;
  orderId: string | null;
  orderCode: string | null;
  kind: ServiceRequestKind;
  note: string;
  status: ServiceRequestStatus;
  createdAt: number;
  resolvedAt: number | null;
}

export interface SimApproval {
  id: string;
  orderId: string;
  orderCode: string;
  kind: ApprovalKind;
  requestedBy: SimRole;
  amount: number;
  reason: string;
  status: ApprovalStatus;
  decidedBy: SimRole | null;
  createdAt: number;
  decidedAt: number | null;
}

export interface SimAuditEvent {
  id: number;
  actorRole: SimRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  outcome: 'SUCCESS' | 'DENIED';
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface SimTableStatus {
  id: string;
  name: string;
  areaName: string;
  capacity: number;
  qrCode: string;
  occupied: boolean;
  activeOrderCount: number;
  activeTotal: number;
  pendingRequests: number;
  oldestActiveOrderAt: number | null;
}

export interface SimCustomerSession {
  sessionId: string;
  tableId: string;
  customerName: string;
  createdAt: number;
  updatedAt: number;
}

export interface ManagerOverview {
  businessDate: string;
  activeShift: SimShift | null;
  occupiedTables: number;
  totalTables: number;
  pendingConfirmations: number;
  kitchenQueued: number;
  kitchenPreparing: number;
  readyToServe: number;
  billRequested: number;
  openServiceRequests: number;
  pendingApprovals: number;
  todayPaidOrders: number;
  todayCancelledOrders: number;
  todayGrossReceipts: number;
  /** @deprecated Alias kept for backward compatibility; represents gross receipts including service & tax for businessDate. */
  todayRevenue: number;
}

export interface OwnerProductMetric {
  itemId: string;
  name: string;
  qtySold: number;
  grossRevenue: number;
}

export interface OwnerReport {
  /** Gross receipts collected from paid orders (product sales net + service charges + tax collected). */
  grossReceipts: number;
  /** @deprecated Alias for grossReceipts kept for backward compatibility. */
  totalRevenue: number;
  /** Product sales subtotal before discount, service charge, and tax. */
  totalSubtotal: number;
  totalService: number;
  totalTax: number;
  totalDiscount: number;
  /** Net cash movement: total cash tendered minus total change returned (= cashPaymentTotal). */
  netCashMovement: number;
  totalCashTendered: number;
  totalChangeReturned: number;
  paidOrderCount: number;
  cancelledOrderCount: number;
  closedShiftCount: number;
  activeShiftCount: number;
  /** Rounded average gross receipt per paid transaction. */
  averageOrderValue: number;
  cashPaymentTotal: number;
  cashPaymentCount: number;
  bestSellers: OwnerProductMetric[];
  shifts: SimShift[];
}

export interface SimSnapshot {
  customerSession: SimCustomerSession;
  activeShift: SimShift | null;
  shifts: SimShift[];
  tables: SimTableStatus[];
  orders: SimOrder[];
  tickets: SimKitchenTicket[];
  heldCarts: SimHeldCart[];
  serviceRequests: SimServiceRequest[];
  approvals: SimApproval[];
  auditEvents: SimAuditEvent[];
  managerOverview: ManagerOverview;
  ownerReport: OwnerReport;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS sim_counters (
  name TEXT PRIMARY KEY,
  val INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_customer_session (
  id TEXT PRIMARY KEY CHECK(id = 'active'),
  session_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_retired_sessions (
  session_id TEXT PRIMARY KEY,
  retired_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_idempotency (
  command_id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_shifts (
  id TEXT PRIMARY KEY,
  shift_code TEXT NOT NULL UNIQUE,
  shift_number INTEGER NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('OPEN','CLOSED')),
  opening_cash INTEGER NOT NULL CHECK(opening_cash >= 0),
  actual_cash INTEGER,
  expected_cash INTEGER,
  variance INTEGER,
  close_reason TEXT,
  opened_by TEXT NOT NULL,
  opened_at INTEGER NOT NULL,
  closed_at INTEGER
);

CREATE TABLE IF NOT EXISTS sim_orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  shift_id TEXT NOT NULL REFERENCES sim_shifts(id),
  source TEXT NOT NULL CHECK(source IN ('CUSTOMER','CASHIER','WAITER')),
  table_id TEXT,
  table_name TEXT,
  customer_name TEXT,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('PENDING_CONFIRMATION','IN_KITCHEN','READY_TO_SERVE','SERVED','BILL_REQUESTED','PAID','CANCELLED')),
  subtotal INTEGER NOT NULL CHECK(subtotal >= 0),
  discount INTEGER NOT NULL CHECK(discount >= 0),
  net INTEGER NOT NULL CHECK(net >= 0),
  service_bps INTEGER NOT NULL CHECK(service_bps >= 0),
  service INTEGER NOT NULL CHECK(service >= 0),
  tax_bps INTEGER NOT NULL CHECK(tax_bps >= 0),
  tax INTEGER NOT NULL CHECK(tax >= 0),
  total INTEGER NOT NULL CHECK(total >= 0),
  cancel_reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sim_orders(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  variant_id TEXT,
  variant_name TEXT,
  option_ids_json TEXT NOT NULL,
  option_names_json TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK(qty > 0),
  unit_price INTEGER NOT NULL CHECK(unit_price >= 0),
  modifier_price INTEGER NOT NULL CHECK(modifier_price >= 0),
  line_total INTEGER NOT NULL CHECK(line_total >= 0),
  note TEXT NOT NULL DEFAULT '',
  kitchen_status TEXT NOT NULL CHECK(kitchen_status IN ('PENDING','PREPARING','READY'))
);

CREATE TABLE IF NOT EXISTS sim_kitchen_tickets (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL UNIQUE REFERENCES sim_orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('QUEUED','PREPARING','READY','SERVED','CANCELLED')),
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  ready_at INTEGER
);

CREATE TABLE IF NOT EXISTS sim_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES sim_orders(id),
  shift_id TEXT NOT NULL REFERENCES sim_shifts(id),
  receipt_code TEXT NOT NULL UNIQUE,
  method TEXT NOT NULL CHECK(method IN ('CASH')),
  amount_due INTEGER NOT NULL CHECK(amount_due >= 0),
  cash_received INTEGER NOT NULL CHECK(cash_received >= amount_due),
  change_amount INTEGER NOT NULL CHECK(change_amount >= 0),
  paid_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_held_carts (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  table_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  lines_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_service_requests (
  id TEXT PRIMARY KEY,
  table_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  order_id TEXT,
  order_code TEXT,
  kind TEXT NOT NULL CHECK(kind IN ('ASSISTANCE','BILL')),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('OPEN','RESOLVED')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);

CREATE TABLE IF NOT EXISTS sim_approvals (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sim_orders(id),
  order_code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('VOID_ORDER','DISCOUNT')),
  requested_by TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount >= 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED')),
  decided_by TEXT,
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);

CREATE TABLE IF NOT EXISTS sim_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`;

const IMMUTABILITY_TRIGGERS_SQL = `
CREATE TRIGGER IF NOT EXISTS sim_shifts_immutable_closed_update
BEFORE UPDATE ON sim_shifts
WHEN OLD.status = 'CLOSED'
BEGIN
  SELECT RAISE(ABORT, 'CLOSED_SHIFT_IMMUTABLE');
END;

CREATE TRIGGER IF NOT EXISTS sim_shifts_immutable_closed_delete
BEFORE DELETE ON sim_shifts
WHEN OLD.status = 'CLOSED'
BEGIN
  SELECT RAISE(ABORT, 'CLOSED_SHIFT_IMMUTABLE');
END;

CREATE TRIGGER IF NOT EXISTS sim_payments_immutable_update
BEFORE UPDATE ON sim_payments
BEGIN
  SELECT RAISE(ABORT, 'PAYMENT_IMMUTABLE');
END;

CREATE TRIGGER IF NOT EXISTS sim_payments_immutable_delete
BEFORE DELETE ON sim_payments
BEGIN
  SELECT RAISE(ABORT, 'PAYMENT_IMMUTABLE');
END;
`;

function assertRule(cond: unknown, code: string): asserts cond {
  if (!cond) throw Error(code);
}

function assertRole(actor: SimRole, allowed: readonly SimRole[], code = 'FORBIDDEN_ROLE'): void {
  if (!allowed.includes(actor)) throw Error(`${code}:${actor}`);
}

function assertMoney(value: unknown, code: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 1e12) {
    throw Error(code);
  }
}

function padCode(prefix: string, num: number, width = 4): string {
  return `${prefix}-${String(num).padStart(width, '0')}`;
}

/**
 * Computes an explicit, deterministic local business-date boundary [dayStartMs, dayEndMs)
 * derived from the engine clock so Manager "today" metrics never leak historical dates.
 */
function businessDateWindow(nowMs: number): { businessDate: string; dayStartMs: number; dayEndMs: number } {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDate();
  const dayStartMs = new Date(year, month, day, 0, 0, 0, 0).getTime();
  const dayEndMs = new Date(year, month, day + 1, 0, 0, 0, 0).getTime();
  const businessDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { businessDate, dayStartMs, dayEndMs };
}

export interface SimEngineOptions {
  db: SimSqlDriver;
  id: () => string;
  hash: (value: string) => Promise<string>;
  now?: () => number;
  guard?: () => void;
}

export class RestaurantSimEngine {
  private readonly db: SimSqlDriver;
  private readonly id: () => string;
  private readonly hash: (value: string) => Promise<string>;
  private readonly now: () => number;
  private readonly guard: () => void;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(opts: SimEngineOptions) {
    this.db = opts.db;
    this.id = opts.id;
    this.hash = opts.hash;
    this.now = opts.now ?? (() => Date.now());
    this.guard = opts.guard ?? (() => {});
  }

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    this.guard();
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => {});
    return next;
  }

  private async tx<T>(fn: () => Promise<T>): Promise<T> {
    await this.db.execAsync('BEGIN IMMEDIATE');
    try {
      const res = await fn();
      await this.db.execAsync('COMMIT');
      return res;
    } catch (err) {
      try {
        await this.db.execAsync('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  private async ensureColumn(table: string, column: string, ddl: string): Promise<void> {
    const cols = await this.db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some(c => c.name === column)) {
      await this.db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl};`);
    }
  }

  private async ensureCustomerSessionRow(): Promise<SimCustomerSession> {
    const row = await this.db.getFirstAsync<{
      session_id: string;
      table_id: string;
      customer_name: string;
      created_at: number;
      updated_at: number;
    }>("SELECT session_id, table_id, customer_name, created_at, updated_at FROM sim_customer_session WHERE id = 'active'");
    if (row) {
      const validTable = SIM_TABLES.some(t => t.id === row.table_id) ? row.table_id : SIM_TABLES[0]!.id;
      return {
        sessionId: row.session_id,
        tableId: validTable,
        customerName: row.customer_name,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    }
    const ts = this.now();
    const sessionId = `sess-${this.id()}`;
    const tableId = SIM_TABLES[0]!.id;
    await this.db.runAsync(
      "INSERT INTO sim_customer_session(id, session_id, table_id, customer_name, created_at, updated_at) VALUES ('active', ?, ?, '', ?, ?)",
      sessionId,
      tableId,
      ts,
      ts,
    );
    return { sessionId, tableId, customerName: '', createdAt: ts, updatedAt: ts };
  }

  async init(): Promise<void> {
    await this.runSerialized(async () => {
      await this.db.execAsync('PRAGMA foreign_keys=ON;');
      await this.db.execAsync(SCHEMA_SQL);
      // Non-destructive CP20 -> CP26 migrations: preserve all existing rows, IDs, receipts, and notes.
      await this.ensureColumn('sim_shifts', 'operator_name', "TEXT NOT NULL DEFAULT 'Kasir QA'");
      await this.ensureColumn('sim_shifts', 'closed_by', 'TEXT');
      await this.ensureColumn('sim_orders', 'customer_session_id', 'TEXT');
      await this.ensureColumn('sim_service_requests', 'customer_session_id', 'TEXT');
      await this.ensureColumn('sim_approvals', 'order_snapshot', 'TEXT');
      await this.ensureColumn('sim_idempotency', 'payload_fingerprint', 'TEXT');
      await this.ensureColumn('sim_audit_events', 'outcome', "TEXT NOT NULL DEFAULT 'SUCCESS'");
      await this.ensureColumn('sim_audit_events', 'metadata_json', 'TEXT');
      await this.db.execAsync(IMMUTABILITY_TRIGGERS_SQL);
      await this.ensureCustomerSessionRow();
    });
  }

  async getCustomerSession(): Promise<SimCustomerSession> {
    return this.runSerialized(() => this.ensureCustomerSessionRow());
  }

  /**
   * Durable CP26 customer session lifecycle:
   * - Survives QA role switching and app force-stop/restart.
   * - Switching tables or explicitly requesting startNewSession generates a fresh sessionId so
   *   prior guest orders on the target table are never exposed.
   */
  async updateCustomerSession(input: {
    tableId?: string;
    customerName?: string;
    startNewSession?: boolean;
  }): Promise<SimCustomerSession> {
    return this.runSerialized(() =>
      this.tx(async () => {
        const current = await this.ensureCustomerSessionRow();
        let nextTableId = current.tableId;
        if (input.tableId !== undefined) {
          const found = SIM_TABLES.find(t => t.id === input.tableId);
          assertRule(found, 'INVALID_TABLE');
          nextTableId = found.id;
        }
        const tableChanged = nextTableId !== current.tableId;
        const rotateSession = Boolean(input.startNewSession) || tableChanged;
        const ts = this.now();
        const nextSessionId = rotateSession ? `sess-${this.id()}` : current.sessionId;
        const nextCreatedAt = rotateSession ? ts : current.createdAt;
        const nextCustomerName =
          input.customerName !== undefined
            ? input.customerName.trim().slice(0, 60)
            : rotateSession
              ? ''
              : current.customerName;

        await this.db.runAsync(
          "UPDATE sim_customer_session SET session_id = ?, table_id = ?, customer_name = ?, created_at = ?, updated_at = ? WHERE id = 'active'",
          nextSessionId,
          nextTableId,
          nextCustomerName,
          nextCreatedAt,
          ts,
        );

        if (rotateSession) {
          await this.db.runAsync(
            'INSERT OR IGNORE INTO sim_retired_sessions(session_id, retired_at) VALUES (?, ?)',
            current.sessionId,
            ts,
          );
          const tableName = SIM_TABLES.find(t => t.id === nextTableId)?.name ?? nextTableId;
          await this.audit(
            'customer',
            'CUSTOMER_SESSION_STARTED',
            'session',
            tableName,
            tableChanged ? `Sesi tamu baru dimulai di ${tableName}` : `Sesi tamu baru dimulai (isolasi riwayat) di ${tableName}`,
            { tableId: nextTableId, rotated: true },
          );
        }

        return {
          sessionId: nextSessionId,
          tableId: nextTableId,
          customerName: nextCustomerName,
          createdAt: nextCreatedAt,
          updatedAt: ts,
        };
      }),
    );
  }

  /** A session ended by table switch / new guest can never act again, even with a stale UI or retry. */
  private async assertSessionNotRetired(sessionId: string): Promise<void> {
    const row = await this.db.getFirstAsync('SELECT session_id FROM sim_retired_sessions WHERE session_id = ?', sessionId);
    assertRule(!row, 'CUSTOMER_SESSION_STALE');
  }

  private async assertActiveCustomerSession(sessionId: string, tableId?: string | null): Promise<void> {
    assertRule(Boolean(sessionId), 'CUSTOMER_SESSION_MISMATCH');
    await this.assertSessionNotRetired(sessionId);
    const active = await this.ensureCustomerSessionRow();
    assertRule(active.sessionId === sessionId, 'CUSTOMER_SESSION_MISMATCH');
    if (tableId !== undefined) assertRule(active.tableId === tableId, 'CUSTOMER_SESSION_MISMATCH');
  }

  private async nextCounter(name: string): Promise<number> {
    const row = await this.db.getFirstAsync<{ val: number }>('SELECT val FROM sim_counters WHERE name = ?', name);
    const next = (row?.val ?? 0) + 1;
    if (row) {
      await this.db.runAsync('UPDATE sim_counters SET val = ? WHERE name = ?', next, name);
    } else {
      await this.db.runAsync('INSERT INTO sim_counters(name, val) VALUES (?, ?)', name, next);
    }
    return next;
  }

  private async checkIdempotency<T>(commandId: string | undefined, action: string, payload: string): Promise<T | null> {
    if (!commandId) return null;
    const row = await this.db.getFirstAsync<{ action: string; result_json: string; payload_fingerprint: string | null }>(
      'SELECT action, result_json, payload_fingerprint FROM sim_idempotency WHERE command_id = ?',
      commandId,
    );
    if (!row) return null;
    assertRule(row.action === action, 'IDEMPOTENCY_ACTION_MISMATCH');
    assertRule(row.payload_fingerprint === await this.hash(payload), 'IDEMPOTENCY_PAYLOAD_MISMATCH');
    return JSON.parse(row.result_json) as T;
  }

  private async assertReplayShift(shiftId: string): Promise<void> {
    const active = await this.getOpenShiftRow();
    assertRule(!active || active.id === shiftId, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
  }

  private async saveIdempotency(commandId: string | undefined, action: string, result: unknown, payload: string): Promise<void> {
    if (!commandId) return;
    await this.db.runAsync(
      'INSERT INTO sim_idempotency(command_id, action, result_json, created_at, payload_fingerprint) VALUES (?, ?, ?, ?, ?)',
      commandId,
      action,
      JSON.stringify(result),
      this.now(),
      await this.hash(payload),
    );
  }

  private async audit(
    actorRole: SimRole,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
    metadata?: Record<string, unknown>,
    outcome: 'SUCCESS' | 'DENIED' = 'SUCCESS',
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO sim_audit_events(actor_role, action, entity_type, entity_id, summary, outcome, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      actorRole,
      action,
      entityType,
      entityId,
      summary,
      outcome,
      metadata ? JSON.stringify(metadata) : null,
      this.now(),
    );
  }

  private async getOpenShiftRow(): Promise<{
    id: string;
    shift_code: string;
    shift_number: number;
    opening_cash: number;
    opened_by: string;
    operator_name: string;
    opened_at: number;
  } | null> {
    return this.db.getFirstAsync(
      "SELECT id, shift_code, shift_number, opening_cash, opened_by, operator_name, opened_at FROM sim_shifts WHERE status = 'OPEN' LIMIT 1",
    );
  }

  private async shiftCashSales(shiftId: string): Promise<number> {
    const row = await this.db.getFirstAsync<{ n: number }>(
      'SELECT COALESCE(SUM(amount_due), 0) AS n FROM sim_payments WHERE shift_id = ?',
      shiftId,
    );
    return row?.n ?? 0;
  }

  async openShift(input: {
    actorRole: SimRole;
    openingCash: number;
    operatorName?: string;
    commandId?: string;
  }): Promise<SimShift> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        assertMoney(input.openingCash, 'INVALID_OPENING_CASH');
        const payload = JSON.stringify([input.actorRole, input.openingCash, (input.operatorName ?? 'Kasir QA').trim().slice(0, 60) || 'Kasir QA']);
        const cached = await this.checkIdempotency<SimShift>(input.commandId, 'OPEN_SHIFT', payload);
        if (cached) {
          await this.assertReplayShift(cached.id);
          return cached;
        }

        const existing = await this.getOpenShiftRow();
        assertRule(!existing, 'SHIFT_ALREADY_OPEN');

        const shiftNumber = await this.nextCounter('shift');
        const shiftId = this.id();
        const shiftCode = padCode('SHF', shiftNumber, 3);
        const openedAt = this.now();
        const operatorName = (input.operatorName ?? 'Kasir QA').trim().slice(0, 60) || 'Kasir QA';

        await this.db.runAsync(
          `INSERT INTO sim_shifts(id, shift_code, shift_number, status, opening_cash, opened_by, operator_name, opened_at)
           VALUES (?, ?, ?, 'OPEN', ?, ?, ?, ?)`,
          shiftId,
          shiftCode,
          shiftNumber,
          input.openingCash,
          input.actorRole,
          operatorName,
          openedAt,
        );

        const shift: SimShift = {
          id: shiftId,
          shiftCode,
          shiftNumber,
          status: 'OPEN',
          openingCash: input.openingCash,
          cashSales: 0,
          expectedCash: input.openingCash,
          actualCash: null,
          variance: null,
          closeReason: null,
          openedBy: input.actorRole,
          operatorName,
          closedBy: null,
          openedAt,
          closedAt: null,
        };

        await this.audit(
          input.actorRole,
          'SHIFT_OPENED',
          'shift',
          shiftCode,
          `Shift ${shiftCode} dibuka oleh ${operatorName} dengan modal ${input.openingCash}`,
          { openingCash: input.openingCash, operatorName },
        );
        await this.saveIdempotency(input.commandId, 'OPEN_SHIFT', shift, payload);
        return shift;
      }),
    );
  }

  async closeShift(input: {
    actorRole: SimRole;
    actualCash: number;
    reason: string;
    commandId?: string;
  }): Promise<SimShift> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        assertMoney(input.actualCash, 'INVALID_ACTUAL_CASH');
        const payload = JSON.stringify([input.actorRole, input.actualCash, input.reason.trim()]);
        const cached = await this.checkIdempotency<SimShift>(input.commandId, 'CLOSE_SHIFT', payload);
        if (cached) {
          await this.assertReplayShift(cached.id);
          assertRule(cached.actualCash === input.actualCash, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
          return cached;
        }

        const open = await this.getOpenShiftRow();
        assertRule(open, 'SHIFT_NOT_OPEN');

        const reason = input.reason.trim();
        assertRule(reason.length >= 3, 'CLOSE_REASON_REQUIRED');

        const openOrders = await this.db.getFirstAsync<{ n: number }>(
          "SELECT COUNT(*) AS n FROM sim_orders WHERE shift_id = ? AND status NOT IN ('PAID','CANCELLED')",
          open.id,
        );
        assertRule((openOrders?.n ?? 0) === 0, 'OPEN_ORDERS_EXIST');

        const heldCount = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sim_held_carts');
        assertRule((heldCount?.n ?? 0) === 0, 'HELD_CARTS_EXIST');

        const cashSales = await this.shiftCashSales(open.id);
        const expectedCash = open.opening_cash + cashSales;
        const variance = input.actualCash - expectedCash;
        if (variance !== 0) {
          assertRule(reason.length >= 5, 'VARIANCE_REASON_REQUIRED');
        }
        const closedAt = this.now();

        await this.db.runAsync(
          `UPDATE sim_shifts
           SET status = 'CLOSED', expected_cash = ?, actual_cash = ?, variance = ?, close_reason = ?, closed_by = ?, closed_at = ?
           WHERE id = ?`,
          expectedCash,
          input.actualCash,
          variance,
          reason,
          input.actorRole,
          closedAt,
          open.id,
        );

        const shift: SimShift = {
          id: open.id,
          shiftCode: open.shift_code,
          shiftNumber: open.shift_number,
          status: 'CLOSED',
          openingCash: open.opening_cash,
          cashSales,
          expectedCash,
          actualCash: input.actualCash,
          variance,
          closeReason: reason,
          openedBy: open.opened_by as SimRole,
          operatorName: open.operator_name,
          closedBy: input.actorRole,
          openedAt: open.opened_at,
          closedAt,
        };

        await this.audit(
          input.actorRole,
          'SHIFT_CLOSED',
          'shift',
          open.shift_code,
          `Shift ${open.shift_code} ditutup · kas diharapkan ${expectedCash} · fisik ${input.actualCash} · selisih ${variance}`,
          { expectedCash, actualCash: input.actualCash, variance, reason },
        );
        await this.saveIdempotency(input.commandId, 'CLOSE_SHIFT', shift, payload);
        return shift;
      }),
    );
  }

  async createOrder(input: {
    actorRole: SimRole;
    source: OrderSource;
    tableId?: string | null;
    customerName?: string | null;
    customerSessionId?: string | null;
    note?: string;
    selections: CartSelectionInput[];
    discount?: number;
    sendToKitchen?: boolean;
    commandId?: string;
  }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        if (input.source === 'CUSTOMER') assertRole(input.actorRole, ['customer']);
        else if (input.source === 'WAITER') assertRole(input.actorRole, ['waiter', 'manager']);
        else assertRole(input.actorRole, ['cashier']);

        const providedSession = input.source === 'CUSTOMER' ? (input.customerSessionId?.trim().slice(0, 80) ?? '') : '';
        if (input.source === 'CUSTOMER') await this.assertActiveCustomerSession(providedSession, input.tableId ?? null);

        assertMoney(input.discount ?? 0, 'INVALID_DISCOUNT');
        const priced = input.selections.map(priceSelection);
        const payload = JSON.stringify([input.actorRole, input.source, input.tableId ?? null, providedSession, input.customerName?.trim().slice(0, 60) || null, (input.note ?? '').trim().slice(0, 200), input.selections.map(i => [i.itemId, i.qty, i.variantId || null, [...(i.optionIds ?? [])].sort(), (i.note ?? '').trim().slice(0, 140)]), input.discount ?? 0, input.sendToKitchen !== false]);
        const cached = await this.checkIdempotency<SimOrder>(input.commandId, 'CREATE_ORDER', payload);
        if (cached) {
          await this.assertReplayShift(cached.shiftId);
          // A replayed commandId must never hand back another guest's / table's order.
          assertRule(
            cached.source === input.source &&
              cached.tableId === (input.tableId ?? null) &&
              (!providedSession || cached.customerSessionId === providedSession),
            'IDEMPOTENCY_PAYLOAD_MISMATCH',
          );
          return cached;
        }

        const openShift = await this.getOpenShiftRow();
        assertRule(openShift, 'SHIFT_NOT_OPEN');

        const table = input.tableId ? SIM_TABLES.find(t => t.id === input.tableId) ?? null : null;
        if (input.source === 'CUSTOMER') {
          assertRule(table, 'TABLE_REQUIRED');
        } else if (input.tableId) {
          assertRule(table, 'INVALID_TABLE');
        }

        const discount = input.discount ?? 0;
        assertMoney(discount, 'INVALID_DISCOUNT');
        if (discount > 0) {
          assertRole(input.actorRole, ['manager', 'owner'], 'DISCOUNT_REQUIRES_APPROVAL');
        }

        const totals = calculateOrderTotals(priced, discount, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps);

        const orderNum = await this.nextCounter('order');
        const orderId = this.id();
        const orderCode = padCode('TVR', orderNum, 4);
        const ts = this.now();
        const note = (input.note ?? '').trim().slice(0, 200);
        const customerName = input.customerName?.trim().slice(0, 60) || null;
        const customerSessionId =
          input.source === 'CUSTOMER'
            ? providedSession
            : null;

        const initialStatus: OrderStatus =
          input.source === 'CUSTOMER'
            ? 'PENDING_CONFIRMATION'
            : input.sendToKitchen === false
              ? 'READY_TO_SERVE'
              : 'IN_KITCHEN';

        await this.db.runAsync(
          `INSERT INTO sim_orders(
            id, order_code, shift_id, source, table_id, table_name, customer_name, customer_session_id, note, status,
            subtotal, discount, net, service_bps, service, tax_bps, tax, total, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          orderId,
          orderCode,
          openShift.id,
          input.source,
          table?.id ?? null,
          table?.name ?? null,
          customerName,
          customerSessionId,
          note,
          initialStatus,
          totals.subtotal,
          totals.discount,
          totals.net,
          totals.serviceBps,
          totals.service,
          totals.taxBps,
          totals.tax,
          totals.total,
          ts,
          ts,
        );

        for (const line of priced) {
          await this.db.runAsync(
            `INSERT INTO sim_order_items(
              id, order_id, item_id, sku, name, variant_id, variant_name,
              option_ids_json, option_names_json, qty, unit_price, modifier_price, line_total, note, kitchen_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            this.id(),
            orderId,
            line.itemId,
            line.sku,
            line.name,
            line.variantId,
            line.variantName,
            JSON.stringify(line.optionIds),
            JSON.stringify(line.optionNames),
            line.qty,
            line.unitPrice,
            line.modifierPrice,
            line.lineTotal,
            line.note,
            initialStatus === 'READY_TO_SERVE' ? 'READY' : 'PENDING',
          );
        }

        if (initialStatus === 'IN_KITCHEN') {
          const ticketNum = await this.nextCounter('ticket');
          await this.db.runAsync(
            `INSERT INTO sim_kitchen_tickets(id, ticket_code, order_id, status, created_at)
             VALUES (?, ?, ?, 'QUEUED', ?)`,
            this.id(),
            padCode('KDS', ticketNum, 4),
            orderId,
            ts,
          );
        }

        const order = await this.loadOrder(orderId);
        await this.audit(
          input.actorRole,
          'ORDER_CREATED',
          'order',
          orderCode,
          `Pesanan ${orderCode} (${table ? table.name : 'Bawa Pulang'}) total ${totals.total}`,
          { subtotal: totals.subtotal, service: totals.service, tax: totals.tax, total: totals.total, source: input.source },
        );
        await this.saveIdempotency(input.commandId, 'CREATE_ORDER', order, payload);
        return order;
      }),
    );
  }

  /**
   * Authoritative customer-scoped order lookup: enforces customer session isolation so a new customer
   * occupying the same table cannot view a previous customer's orders or receipts.
   */
  async listOrdersForCustomer(input: { tableId: string; customerSessionId: string }): Promise<SimOrder[]> {
    return this.runSerialized(async () => {
      assertRule(input.tableId && input.customerSessionId.trim().length > 0, 'CUSTOMER_SESSION_REQUIRED');
      const active = await this.ensureCustomerSessionRow();
      if (active.sessionId !== input.customerSessionId.trim() || active.tableId !== input.tableId) return [];
      const rows = await this.db.getAllAsync<{ id: string }>(
        "SELECT id FROM sim_orders WHERE table_id = ? AND customer_session_id = ? AND status != 'CANCELLED' ORDER BY created_at DESC",
        input.tableId,
        input.customerSessionId.trim(),
      );
      const out: SimOrder[] = [];
      for (const r of rows) out.push(await this.loadOrder(r.id));
      return out;
    });
  }

  async confirmOrder(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['waiter', 'manager']);
        const row = await this.db.getFirstAsync<{ id: string; order_code: string; status: OrderStatus }>(
          'SELECT id, order_code, status FROM sim_orders WHERE id = ?',
          input.orderId,
        );
        assertRule(row, 'ORDER_NOT_FOUND');
        assertRule(row.status === 'PENDING_CONFIRMATION', 'INVALID_ORDER_TRANSITION');

        const ts = this.now();
        await this.db.runAsync("UPDATE sim_orders SET status = 'IN_KITCHEN', updated_at = ? WHERE id = ?", ts, row.id);

        const existingTicket = await this.db.getFirstAsync<{ id: string }>(
          'SELECT id FROM sim_kitchen_tickets WHERE order_id = ?',
          row.id,
        );
        if (!existingTicket) {
          const ticketNum = await this.nextCounter('ticket');
          await this.db.runAsync(
            `INSERT INTO sim_kitchen_tickets(id, ticket_code, order_id, status, created_at)
             VALUES (?, ?, ?, 'QUEUED', ?)`,
            this.id(),
            padCode('KDS', ticketNum, 4),
            row.id,
            ts,
          );
        }

        await this.audit(input.actorRole, 'ORDER_CONFIRMED', 'order', row.order_code, `Pesanan ${row.order_code} dikonfirmasi & dikirim ke dapur`);
        return this.loadOrder(row.id);
      }),
    );
  }

  async addItemsToOrder(input: {
    actorRole: SimRole;
    orderId: string;
    selections: CartSelectionInput[];
  }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['waiter', 'cashier', 'manager']);
        const order = await this.loadOrder(input.orderId);
        assertRule(!['PAID', 'CANCELLED'].includes(order.status), 'ORDER_LOCKED');

        const added = input.selections.map(priceSelection);
        for (const line of added) {
          await this.db.runAsync(
            `INSERT INTO sim_order_items(
              id, order_id, item_id, sku, name, variant_id, variant_name,
              option_ids_json, option_names_json, qty, unit_price, modifier_price, line_total, note, kitchen_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
            this.id(),
            order.id,
            line.itemId,
            line.sku,
            line.name,
            line.variantId,
            line.variantName,
            JSON.stringify(line.optionIds),
            JSON.stringify(line.optionNames),
            line.qty,
            line.unitPrice,
            line.modifierPrice,
            line.lineTotal,
            line.note,
          );
        }

        const allLines: PricedLine[] = [
          ...order.items.map(i => ({
            itemId: i.itemId,
            sku: i.sku,
            name: i.name,
            variantId: i.variantId,
            variantName: i.variantName,
            optionIds: i.optionIds,
            optionNames: i.optionNames,
            qty: i.qty,
            unitPrice: i.unitPrice,
            modifierPrice: i.modifierPrice,
            lineTotal: i.lineTotal,
            note: i.note,
          })),
          ...added,
        ];
        const totals = calculateOrderTotals(allLines, order.totals.discount, order.totals.serviceBps, order.totals.taxBps);
        const ts = this.now();
        const nextStatus: OrderStatus = order.status === 'PENDING_CONFIRMATION' ? 'PENDING_CONFIRMATION' : 'IN_KITCHEN';

        await this.db.runAsync(
          `UPDATE sim_orders
           SET subtotal = ?, discount = ?, net = ?, service = ?, tax = ?, total = ?, status = ?, updated_at = ?
           WHERE id = ?`,
          totals.subtotal,
          totals.discount,
          totals.net,
          totals.service,
          totals.tax,
          totals.total,
          nextStatus,
          ts,
          order.id,
        );

        if (nextStatus === 'IN_KITCHEN') {
          const ticket = await this.db.getFirstAsync<{ id: string }>(
            'SELECT id FROM sim_kitchen_tickets WHERE order_id = ?',
            order.id,
          );
          if (ticket) {
            await this.db.runAsync("UPDATE sim_kitchen_tickets SET status = 'QUEUED', ready_at = NULL WHERE id = ?", ticket.id);
          } else {
            const ticketNum = await this.nextCounter('ticket');
            await this.db.runAsync(
              `INSERT INTO sim_kitchen_tickets(id, ticket_code, order_id, status, created_at)
               VALUES (?, ?, ?, 'QUEUED', ?)`,
              this.id(),
              padCode('KDS', ticketNum, 4),
              order.id,
              ts,
            );
          }
        }

        await this.audit(
          input.actorRole,
          'ORDER_ITEMS_ADDED',
          'order',
          order.orderCode,
          `+${added.reduce((s, l) => s + l.qty, 0)} item ditambahkan ke ${order.orderCode}`,
          { newTotal: totals.total },
        );
        return this.loadOrder(order.id);
      }),
    );
  }

  async startKitchenPrep(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['kitchen', 'manager']);
        const row = await this.db.getFirstAsync<{ id: string; ticket_code: string; order_id: string; status: TicketStatus }>(
          'SELECT id, ticket_code, order_id, status FROM sim_kitchen_tickets WHERE id = ?',
          input.ticketId,
        );
        assertRule(row, 'TICKET_NOT_FOUND');
        assertRule(row.status === 'QUEUED', 'INVALID_TICKET_TRANSITION');

        const ts = this.now();
        await this.db.runAsync(
          "UPDATE sim_kitchen_tickets SET status = 'PREPARING', started_at = ? WHERE id = ?",
          ts,
          row.id,
        );
        await this.db.runAsync(
          "UPDATE sim_order_items SET kitchen_status = 'PREPARING' WHERE order_id = ? AND kitchen_status = 'PENDING'",
          row.order_id,
        );
        await this.db.runAsync('UPDATE sim_orders SET updated_at = ? WHERE id = ?', ts, row.order_id);
        await this.audit(input.actorRole, 'KITCHEN_PREP_STARTED', 'ticket', row.ticket_code, `Dapur mulai memasak ${row.ticket_code}`);
        return this.loadTicket(row.id);
      }),
    );
  }

  async markKitchenItemReady(input: { actorRole: SimRole; orderItemId: string }): Promise<SimKitchenTicket> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['kitchen', 'manager']);
        const item = await this.db.getFirstAsync<{ id: string; order_id: string; name: string; kitchen_status: string }>(
          'SELECT id, order_id, name, kitchen_status FROM sim_order_items WHERE id = ?',
          input.orderItemId,
        );
        assertRule(item, 'ORDER_ITEM_NOT_FOUND');
        const orderRow = await this.db.getFirstAsync<{ status: OrderStatus }>(
          'SELECT status FROM sim_orders WHERE id = ?',
          item.order_id,
        );
        assertRule(orderRow && !['PAID', 'CANCELLED'].includes(orderRow.status), 'ORDER_LOCKED');
        const ticket = await this.db.getFirstAsync<{ id: string; ticket_code: string; status: TicketStatus; started_at: number | null }>(
          'SELECT id, ticket_code, status, started_at FROM sim_kitchen_tickets WHERE order_id = ?',
          item.order_id,
        );
        assertRule(ticket, 'TICKET_NOT_FOUND');
        assertRule(ticket.status === 'QUEUED' || ticket.status === 'PREPARING', 'INVALID_TICKET_TRANSITION');

        const ts = this.now();
        await this.db.runAsync("UPDATE sim_order_items SET kitchen_status = 'READY' WHERE id = ?", item.id);
        if (!ticket.started_at) {
          await this.db.runAsync("UPDATE sim_kitchen_tickets SET status = 'PREPARING', started_at = ? WHERE id = ?", ts, ticket.id);
        }
        await this.db.runAsync('UPDATE sim_orders SET updated_at = ? WHERE id = ?', ts, item.order_id);
        await this.audit(input.actorRole, 'KITCHEN_ITEM_READY', 'ticket', ticket.ticket_code, `Item ${item.name} pada ${ticket.ticket_code} siap`);
        return this.loadTicket(ticket.id);
      }),
    );
  }

  /**
   * Authoritative CP21 KDS guard: completing a kitchen ticket requires the ticket to be PREPARING
   * and ALL order items to be marked READY first. Never allows skipping unfinished items.
   */
  async completeKitchenTicket(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['kitchen', 'manager']);
        const row = await this.db.getFirstAsync<{ id: string; ticket_code: string; order_id: string; status: TicketStatus; started_at: number | null }>(
          'SELECT id, ticket_code, order_id, status, started_at FROM sim_kitchen_tickets WHERE id = ?',
          input.ticketId,
        );
        assertRule(row, 'TICKET_NOT_FOUND');
        assertRule(row.status === 'PREPARING', 'INVALID_TICKET_TRANSITION');

        const unfinished = await this.db.getFirstAsync<{ n: number }>(
          "SELECT COUNT(*) AS n FROM sim_order_items WHERE order_id = ? AND kitchen_status != 'READY'",
          row.order_id,
        );
        assertRule((unfinished?.n ?? 0) === 0, 'KITCHEN_ITEMS_INCOMPLETE');

        const ts = this.now();
        await this.db.runAsync(
          "UPDATE sim_kitchen_tickets SET status = 'READY', started_at = COALESCE(started_at, ?), ready_at = ? WHERE id = ?",
          ts,
          ts,
          row.id,
        );
        await this.db.runAsync("UPDATE sim_orders SET status = 'READY_TO_SERVE', updated_at = ? WHERE id = ?", ts, row.order_id);
        await this.audit(input.actorRole, 'KITCHEN_TICKET_READY', 'ticket', row.ticket_code, `Tiket ${row.ticket_code} selesai & siap disajikan`);
        return this.loadTicket(row.id);
      }),
    );
  }

  async markOrderServed(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['waiter', 'manager']);
        const row = await this.db.getFirstAsync<{ id: string; order_code: string; status: OrderStatus }>(
          'SELECT id, order_code, status FROM sim_orders WHERE id = ?',
          input.orderId,
        );
        assertRule(row, 'ORDER_NOT_FOUND');
        assertRule(row.status === 'READY_TO_SERVE', 'INVALID_ORDER_TRANSITION');

        const ts = this.now();
        await this.db.runAsync("UPDATE sim_orders SET status = 'SERVED', updated_at = ? WHERE id = ?", ts, row.id);
        await this.db.runAsync("UPDATE sim_kitchen_tickets SET status = 'SERVED' WHERE order_id = ?", row.id);
        await this.audit(input.actorRole, 'ORDER_SERVED', 'order', row.order_code, `Pesanan ${row.order_code} telah diantar ke meja`);
        return this.loadOrder(row.id);
      }),
    );
  }

  async requestAssistance(input: {
    actorRole: SimRole;
    tableId: string;
    orderId?: string | null;
    customerSessionId?: string | null;
    note?: string;
  }): Promise<SimServiceRequest> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['customer', 'waiter']);
        const table = SIM_TABLES.find(t => t.id === input.tableId);
        assertRule(table, 'INVALID_TABLE');
        if (input.actorRole === 'customer') {
          await this.assertActiveCustomerSession(input.customerSessionId?.trim() ?? '', table.id);
        }
        let orderCode: string | null = null;
        if (input.orderId) {
          const o = await this.db.getFirstAsync<{
            order_code: string;
            table_id: string | null;
            customer_session_id: string | null;
            status: OrderStatus;
          }>('SELECT order_code, table_id, customer_session_id, status FROM sim_orders WHERE id = ?', input.orderId);
          assertRule(o, 'ORDER_NOT_FOUND');
          assertRule(o.table_id === table.id, 'INVALID_TABLE');
          assertRule(!['PAID', 'CANCELLED'].includes(o.status), 'ORDER_LOCKED');
          if (input.actorRole === 'customer') {
            const provided = input.customerSessionId?.trim() ?? '';
            assertRule(Boolean(o.customer_session_id) && provided === o.customer_session_id, 'CUSTOMER_SESSION_MISMATCH');
          }
          orderCode = o.order_code;
        }
        const id = this.id();
        const ts = this.now();
        const note = (input.note ?? 'Membutuhkan bantuan pelayan').trim().slice(0, 140);
        const sessionScope = input.actorRole === 'customer' ? input.customerSessionId!.trim() : null;
        const open = await this.db.getFirstAsync<{ id: string; created_at: number }>(
          "SELECT id, created_at FROM sim_service_requests WHERE table_id = ? AND order_id IS ? AND kind = 'ASSISTANCE' AND note = ? AND status = 'OPEN' AND customer_session_id IS ?",
          table.id,
          input.orderId ?? null,
          note,
          sessionScope,
        );
        if (open) {
          return {
            id: open.id,
            tableId: table.id,
            tableName: table.name,
            orderId: input.orderId ?? null,
            orderCode,
            kind: 'ASSISTANCE',
            note,
            status: 'OPEN',
            createdAt: open.created_at,
            resolvedAt: null,
          };
        }
        await this.db.runAsync(
          `INSERT INTO sim_service_requests(id, table_id, table_name, order_id, order_code, kind, note, status, created_at, customer_session_id)
           VALUES (?, ?, ?, ?, ?, 'ASSISTANCE', ?, 'OPEN', ?, ?)`,
          id,
          table.id,
          table.name,
          input.orderId ?? null,
          orderCode,
          note,
          ts,
          sessionScope,
        );
        await this.audit(input.actorRole, 'ASSISTANCE_REQUESTED', 'table', table.name, `${table.name} meminta bantuan: ${note}`);
        return {
          id,
          tableId: table.id,
          tableName: table.name,
          orderId: input.orderId ?? null,
          orderCode,
          kind: 'ASSISTANCE',
          note,
          status: 'OPEN',
          createdAt: ts,
          resolvedAt: null,
        };
      }),
    );
  }

  async requestBill(input: { actorRole: SimRole; orderId: string; customerSessionId?: string }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['customer', 'waiter', 'cashier']);
        if (input.actorRole === 'customer') {
          await this.assertActiveCustomerSession(input.customerSessionId?.trim() ?? '');
        }
        const row = await this.db.getFirstAsync<{
          id: string;
          order_code: string;
          status: OrderStatus;
          table_id: string | null;
          table_name: string | null;
          customer_session_id: string | null;
        }>('SELECT id, order_code, status, table_id, table_name, customer_session_id FROM sim_orders WHERE id = ?', input.orderId);
        assertRule(row, 'ORDER_NOT_FOUND');
        if (input.actorRole === 'customer') {
          const provided = input.customerSessionId?.trim() ?? '';
          assertRule(Boolean(row.customer_session_id) && provided === row.customer_session_id, 'CUSTOMER_SESSION_MISMATCH');
          await this.assertActiveCustomerSession(provided, row.table_id);
        }
        assertRule(!['PAID', 'CANCELLED', 'PENDING_CONFIRMATION'].includes(row.status), 'INVALID_BILL_REQUEST');
        if (row.status === 'BILL_REQUESTED') {
          return this.loadOrder(row.id);
        }

        const ts = this.now();
        await this.db.runAsync("UPDATE sim_orders SET status = 'BILL_REQUESTED', updated_at = ? WHERE id = ?", ts, row.id);

        if (row.table_id && row.table_name) {
          const existing = await this.db.getFirstAsync<{ id: string }>(
            "SELECT id FROM sim_service_requests WHERE order_id = ? AND kind = 'BILL' AND status = 'OPEN'",
            row.id,
          );
          if (!existing) {
            await this.db.runAsync(
              `INSERT INTO sim_service_requests(id, table_id, table_name, order_id, order_code, kind, note, status, created_at)
               VALUES (?, ?, ?, ?, ?, 'BILL', 'Pelanggan meminta tagihan', 'OPEN', ?)`,
              this.id(),
              row.table_id,
              row.table_name,
              row.id,
              row.order_code,
              ts,
            );
          }
        }

        await this.audit(input.actorRole, 'BILL_REQUESTED', 'order', row.order_code, `Tagihan diminta untuk ${row.order_code}`);
        return this.loadOrder(row.id);
      }),
    );
  }

  async resolveServiceRequest(input: { actorRole: SimRole; requestId: string }): Promise<void> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['waiter', 'cashier', 'manager']);
        const row = await this.db.getFirstAsync<{ id: string; table_name: string; kind: string; status: string }>(
          'SELECT id, table_name, kind, status FROM sim_service_requests WHERE id = ?',
          input.requestId,
        );
        assertRule(row, 'SERVICE_REQUEST_NOT_FOUND');
        if (row.status === 'RESOLVED') return;
        await this.db.runAsync(
          "UPDATE sim_service_requests SET status = 'RESOLVED', resolved_at = ? WHERE id = ?",
          this.now(),
          row.id,
        );
        await this.audit(input.actorRole, 'SERVICE_REQUEST_RESOLVED', 'table', row.table_name, `Permintaan ${row.kind} di ${row.table_name} selesai`);
      }),
    );
  }

  async payOrder(input: {
    actorRole: SimRole;
    orderId: string;
    cashReceived: number;
    commandId?: string;
  }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        assertMoney(input.cashReceived, 'INVALID_CASH_AMOUNT');
        const payload = JSON.stringify([input.actorRole, input.orderId, input.cashReceived]);
        const cached = await this.checkIdempotency<SimOrder>(input.commandId, 'PAY_ORDER', payload);
        if (cached) {
          assertRule(
            cached.id === input.orderId && cached.payment?.cashReceived === input.cashReceived,
            'IDEMPOTENCY_PAYLOAD_MISMATCH',
          );
          return cached;
        }

        const openShift = await this.getOpenShiftRow();
        assertRule(openShift, 'SHIFT_NOT_OPEN');

        const order = await this.loadOrder(input.orderId);
        assertRule(order.status !== 'PAID', 'ORDER_ALREADY_PAID');
        assertRule(order.status !== 'CANCELLED', 'ORDER_CANCELLED');
        assertRule(order.shiftId === openShift.id, 'SHIFT_NOT_OPEN');
        assertRule(input.cashReceived >= order.totals.total, 'INSUFFICIENT_CASH');

        const existingPayment = await this.db.getFirstAsync<{ id: string }>(
          'SELECT id FROM sim_payments WHERE order_id = ?',
          order.id,
        );
        assertRule(!existingPayment, 'ORDER_ALREADY_PAID');

        const receiptNum = await this.nextCounter('receipt');
        const receiptCode = padCode('STR', receiptNum, 4);
        const changeAmount = input.cashReceived - order.totals.total;
        const ts = this.now();

        await this.db.runAsync(
          `INSERT INTO sim_payments(id, order_id, shift_id, receipt_code, method, amount_due, cash_received, change_amount, paid_at)
           VALUES (?, ?, ?, ?, 'CASH', ?, ?, ?, ?)`,
          this.id(),
          order.id,
          openShift.id,
          receiptCode,
          order.totals.total,
          input.cashReceived,
          changeAmount,
          ts,
        );

        await this.db.runAsync("UPDATE sim_orders SET status = 'PAID', updated_at = ? WHERE id = ?", ts, order.id);
        await this.db.runAsync(
          "UPDATE sim_service_requests SET status = 'RESOLVED', resolved_at = ? WHERE order_id = ? AND kind = 'BILL' AND status = 'OPEN'",
          ts,
          order.id,
        );
        await this.db.runAsync(
          "UPDATE sim_kitchen_tickets SET status = 'SERVED' WHERE order_id = ? AND status = 'READY'",
          order.id,
        );

        const paidOrder = await this.loadOrder(order.id);
        await this.audit(
          input.actorRole,
          'ORDER_PAID',
          'payment',
          receiptCode,
          `Pembayaran tunai ${order.orderCode} (${receiptCode}): tagihan ${order.totals.total}, terima ${input.cashReceived}, kembali ${changeAmount}`,
          {
            orderCode: order.orderCode,
            shiftCode: openShift.shift_code,
            amountDue: order.totals.total,
            cashReceived: input.cashReceived,
            changeAmount,
          },
        );
        await this.saveIdempotency(input.commandId, 'PAY_ORDER', paidOrder, payload);
        return paidOrder;
      }),
    );
  }

  async cancelOrder(input: {
    actorRole: SimRole;
    orderId: string;
    reason: string;
    commandId?: string;
  }): Promise<SimOrder> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier', 'manager', 'owner']);
        const payload = JSON.stringify([input.actorRole, input.orderId, input.reason.trim()]);
        const cached = await this.checkIdempotency<SimOrder>(input.commandId, 'CANCEL_ORDER', payload);
        if (cached) {
          assertRule(cached.id === input.orderId, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
          return cached;
        }

        const reason = input.reason.trim();
        assertRule(reason.length >= 3, 'CANCEL_REASON_REQUIRED');

        const order = await this.loadOrder(input.orderId);
        assertRule(order.status !== 'PAID', 'CANNOT_CANCEL_PAID_ORDER');
        assertRule(order.status !== 'CANCELLED', 'ORDER_ALREADY_CANCELLED');
        // CP28: Once an order has entered kitchen/service, cashier cannot bypass supervisor approval.
        if (input.actorRole === 'cashier' && order.status !== 'PENDING_CONFIRMATION') {
          throw Error('VOID_REQUIRES_APPROVAL');
        }

        const ts = this.now();
        await this.db.runAsync(
          "UPDATE sim_orders SET status = 'CANCELLED', cancel_reason = ?, updated_at = ? WHERE id = ?",
          reason,
          ts,
          order.id,
        );
        await this.db.runAsync("UPDATE sim_kitchen_tickets SET status = 'CANCELLED' WHERE order_id = ?", order.id);
        await this.db.runAsync(
          "UPDATE sim_service_requests SET status = 'RESOLVED', resolved_at = ? WHERE order_id = ? AND status = 'OPEN'",
          ts,
          order.id,
        );

        const cancelled = await this.loadOrder(order.id);
        await this.audit(input.actorRole, 'ORDER_CANCELLED', 'order', order.orderCode, `Pesanan ${order.orderCode} dibatalkan: ${reason}`, {
          reason,
        });
        await this.saveIdempotency(input.commandId, 'CANCEL_ORDER', cancelled, payload);
        return cancelled;
      }),
    );
  }

  private approvalSnapshot(order: SimOrder): string {
    return JSON.stringify({
      totals: order.totals,
      items: order.items.map(i => ({
        itemId: i.itemId, variantId: i.variantId, optionIds: i.optionIds,
        qty: i.qty, unitPrice: i.unitPrice, modifierPrice: i.modifierPrice,
        lineTotal: i.lineTotal, note: i.note,
      })),
    });
  }

  async requestApproval(input: {
    actorRole: SimRole;
    orderId: string;
    kind: ApprovalKind;
    amount: number;
    reason: string;
  }): Promise<SimApproval> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier', 'waiter']);
        const order = await this.loadOrder(input.orderId);
        assertRule(!['PAID', 'CANCELLED'].includes(order.status), 'ORDER_LOCKED');
        const reason = input.reason.trim();
        assertRule(reason.length >= 3, 'APPROVAL_REASON_REQUIRED');
        assertMoney(input.amount, 'INVALID_APPROVAL_AMOUNT');
        assertRule(input.amount <= order.totals.subtotal, 'INVALID_APPROVAL_AMOUNT');
        assertRule(input.kind !== 'DISCOUNT' || input.amount > 0, 'INVALID_APPROVAL_AMOUNT');
        const pending = await this.db.getFirstAsync(
          "SELECT id FROM sim_approvals WHERE order_id = ? AND kind = ? AND status = 'PENDING'",
          order.id,
          input.kind,
        );
        assertRule(!pending, 'APPROVAL_ALREADY_PENDING');

        const id = this.id();
        const ts = this.now();
        await this.db.runAsync(
          `INSERT INTO sim_approvals(id, order_id, order_code, kind, requested_by, amount, reason, status, created_at, order_snapshot)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
          id,
          order.id,
          order.orderCode,
          input.kind,
          input.actorRole,
          input.amount,
          reason,
          ts,
          this.approvalSnapshot(order),
        );
        await this.audit(input.actorRole, 'APPROVAL_REQUESTED', 'approval', order.orderCode, `Permintaan ${input.kind} untuk ${order.orderCode}`, {
          approvalId: id,
          orderId: order.id,
          kind: input.kind,
          amount: input.amount,
          reason,
        });
        return {
          id,
          orderId: order.id,
          orderCode: order.orderCode,
          kind: input.kind,
          requestedBy: input.actorRole,
          amount: input.amount,
          reason,
          status: 'PENDING',
          decidedBy: null,
          createdAt: ts,
          decidedAt: null,
        };
      }),
    );
  }

  async decideApproval(input: {
    actorRole: SimRole;
    approvalId: string;
    approve: boolean;
  }): Promise<SimApproval> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['manager', 'owner']);
        const row = await this.db.getFirstAsync<{
          id: string;
          order_id: string;
          order_code: string;
          kind: ApprovalKind;
          requested_by: SimRole;
          amount: number;
          reason: string;
          status: ApprovalStatus;
          created_at: number;
          order_snapshot: string | null;
        }>('SELECT * FROM sim_approvals WHERE id = ?', input.approvalId);
        assertRule(row, 'APPROVAL_NOT_FOUND');
        assertRule(row.status === 'PENDING', 'APPROVAL_ALREADY_DECIDED');
        assertRule(row.requested_by !== input.actorRole, 'SELF_APPROVAL_FORBIDDEN');

        const order = await this.loadOrder(row.order_id);
        // CP28: Never mark an approval as APPROVED if the underlying order is already PAID or CANCELLED.
        if (input.approve) {
          assertRule(!['PAID', 'CANCELLED'].includes(order.status), 'ORDER_LOCKED');
          assertRule(row.order_snapshot === this.approvalSnapshot(order), 'APPROVAL_STALE');
          assertMoney(row.amount, 'INVALID_APPROVAL_AMOUNT');
          assertRule(row.amount <= order.totals.subtotal, 'INVALID_APPROVAL_AMOUNT');
          assertRule(row.kind !== 'DISCOUNT' || row.amount > 0, 'INVALID_APPROVAL_AMOUNT');
        }

        const ts = this.now();
        const nextStatus: ApprovalStatus = input.approve ? 'APPROVED' : 'REJECTED';
        await this.db.runAsync(
          'UPDATE sim_approvals SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?',
          nextStatus,
          input.actorRole,
          ts,
          row.id,
        );

        if (input.approve) {
          if (row.kind === 'VOID_ORDER') {
            await this.db.runAsync(
              "UPDATE sim_orders SET status = 'CANCELLED', cancel_reason = ?, updated_at = ? WHERE id = ?",
              `Disetujui ${input.actorRole}: ${row.reason}`,
              ts,
              order.id,
            );
            await this.db.runAsync("UPDATE sim_kitchen_tickets SET status = 'CANCELLED' WHERE order_id = ?", order.id);
            await this.db.runAsync(
              "UPDATE sim_service_requests SET status = 'RESOLVED', resolved_at = ? WHERE order_id = ? AND status = 'OPEN'",
              ts,
              order.id,
            );
          } else if (row.kind === 'DISCOUNT') {
            const lines: PricedLine[] = order.items.map(i => ({
              itemId: i.itemId,
              sku: i.sku,
              name: i.name,
              variantId: i.variantId,
              variantName: i.variantName,
              optionIds: i.optionIds,
              optionNames: i.optionNames,
              qty: i.qty,
              unitPrice: i.unitPrice,
              modifierPrice: i.modifierPrice,
              lineTotal: i.lineTotal,
              note: i.note,
            }));
            const totals = calculateOrderTotals(lines, row.amount, order.totals.serviceBps, order.totals.taxBps);
            await this.db.runAsync(
              'UPDATE sim_orders SET discount = ?, net = ?, service = ?, tax = ?, total = ?, updated_at = ? WHERE id = ?',
              totals.discount,
              totals.net,
              totals.service,
              totals.tax,
              totals.total,
              ts,
              order.id,
            );
          }
        }

        await this.audit(
          input.actorRole,
          input.approve ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED',
          'approval',
          row.order_code,
          `${row.kind} untuk ${row.order_code} ${input.approve ? 'disetujui' : 'ditolak'}`,
          {
            approvalId: row.id,
            orderId: row.order_id,
            requestedBy: row.requested_by,
            kind: row.kind,
            amount: row.amount,
            approve: input.approve,
            orderStatusBefore: order.status,
            totalBefore: order.totals.total,
            totalAfter: (await this.loadOrder(row.order_id)).totals.total,
          },
        );

        return {
          id: row.id,
          orderId: row.order_id,
          orderCode: row.order_code,
          kind: row.kind,
          requestedBy: row.requested_by,
          amount: row.amount,
          reason: row.reason,
          status: nextStatus,
          decidedBy: input.actorRole,
          createdAt: row.created_at,
          decidedAt: ts,
        };
      }),
    );
  }

  async holdCart(input: {
    actorRole: SimRole;
    label: string;
    tableId?: string | null;
    note?: string;
    selections: CartSelectionInput[];
  }): Promise<SimHeldCart> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        const openShift = await this.getOpenShiftRow();
        assertRule(openShift, 'SHIFT_NOT_OPEN');
        const label = input.label.trim();
        assertRule(label.length >= 2 && label.length <= 40, 'INVALID_HOLD_LABEL');
        const count = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sim_held_carts');
        assertRule((count?.n ?? 0) < 20, 'HELD_CART_LIMIT');

        const lines = input.selections.map(priceSelection);
        const totals = calculateOrderTotals(lines, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps);
        const id = this.id();
        const ts = this.now();
        const note = (input.note ?? '').trim().slice(0, 140);

        await this.db.runAsync(
          'INSERT INTO sim_held_carts(id, label, table_id, note, lines_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          id,
          label,
          input.tableId ?? null,
          note,
          JSON.stringify(lines),
          ts,
        );
        return { id, label, tableId: input.tableId ?? null, note, lines, totals, createdAt: ts };
      }),
    );
  }

  async recallHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<SimHeldCart> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        const row = await this.db.getFirstAsync<{
          id: string;
          label: string;
          table_id: string | null;
          note: string;
          lines_json: string;
          created_at: number;
        }>('SELECT * FROM sim_held_carts WHERE id = ?', input.heldId);
        assertRule(row, 'HELD_CART_NOT_FOUND');
        await this.db.runAsync('DELETE FROM sim_held_carts WHERE id = ?', row.id);
        const lines = JSON.parse(row.lines_json) as PricedLine[];
        const totals = calculateOrderTotals(lines, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps);
        return { id: row.id, label: row.label, tableId: row.table_id, note: row.note, lines, totals, createdAt: row.created_at };
      }),
    );
  }

  async discardHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<void> {
    return this.runSerialized(() =>
      this.tx(async () => {
        assertRole(input.actorRole, ['cashier']);
        await this.db.runAsync('DELETE FROM sim_held_carts WHERE id = ?', input.heldId);
      }),
    );
  }

  private async loadOrder(orderId: string): Promise<SimOrder> {
    const o = await this.db.getFirstAsync<{
      id: string;
      order_code: string;
      shift_id: string;
      source: OrderSource;
      table_id: string | null;
      table_name: string | null;
      customer_name: string | null;
      customer_session_id: string | null;
      note: string;
      status: OrderStatus;
      subtotal: number;
      discount: number;
      net: number;
      service_bps: number;
      service: number;
      tax_bps: number;
      tax: number;
      total: number;
      cancel_reason: string | null;
      created_at: number;
      updated_at: number;
    }>('SELECT * FROM sim_orders WHERE id = ?', orderId);
    assertRule(o, 'ORDER_NOT_FOUND');

    const itemRows = await this.db.getAllAsync<{
      id: string;
      order_id: string;
      item_id: string;
      sku: string;
      name: string;
      variant_id: string | null;
      variant_name: string | null;
      option_ids_json: string;
      option_names_json: string;
      qty: number;
      unit_price: number;
      modifier_price: number;
      line_total: number;
      note: string;
      kitchen_status: 'PENDING' | 'PREPARING' | 'READY';
    }>('SELECT * FROM sim_order_items WHERE order_id = ? ORDER BY rowid ASC', orderId);

    const payRow = await this.db.getFirstAsync<{
      id: string;
      order_id: string;
      shift_id: string;
      receipt_code: string;
      method: 'CASH';
      amount_due: number;
      cash_received: number;
      change_amount: number;
      paid_at: number;
    }>('SELECT * FROM sim_payments WHERE order_id = ?', orderId);

    return {
      id: o.id,
      orderCode: o.order_code,
      shiftId: o.shift_id,
      source: o.source,
      tableId: o.table_id,
      tableName: o.table_name,
      customerName: o.customer_name,
      customerSessionId: o.customer_session_id ?? null,
      note: o.note,
      status: o.status,
      totals: {
        subtotal: o.subtotal,
        discount: o.discount,
        net: o.net,
        serviceBps: o.service_bps,
        service: o.service,
        taxBps: o.tax_bps,
        tax: o.tax,
        total: o.total,
      },
      items: itemRows.map(i => ({
        id: i.id,
        orderId: i.order_id,
        itemId: i.item_id,
        sku: i.sku,
        name: i.name,
        variantId: i.variant_id,
        variantName: i.variant_name,
        optionIds: JSON.parse(i.option_ids_json) as string[],
        optionNames: JSON.parse(i.option_names_json) as string[],
        qty: i.qty,
        unitPrice: i.unit_price,
        modifierPrice: i.modifier_price,
        lineTotal: i.line_total,
        note: i.note,
        kitchenStatus: i.kitchen_status,
      })),
      payment: payRow
        ? {
            id: payRow.id,
            orderId: payRow.order_id,
            shiftId: payRow.shift_id,
            receiptCode: payRow.receipt_code,
            method: payRow.method,
            amountDue: payRow.amount_due,
            cashReceived: payRow.cash_received,
            changeAmount: payRow.change_amount,
            paidAt: payRow.paid_at,
          }
        : null,
      cancelReason: o.cancel_reason,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  }

  private async loadTicket(ticketId: string): Promise<SimKitchenTicket> {
    const t = await this.db.getFirstAsync<{
      id: string;
      ticket_code: string;
      order_id: string;
      status: TicketStatus;
      created_at: number;
      started_at: number | null;
      ready_at: number | null;
    }>('SELECT * FROM sim_kitchen_tickets WHERE id = ?', ticketId);
    assertRule(t, 'TICKET_NOT_FOUND');
    const order = await this.loadOrder(t.order_id);
    const readyItemCount = order.items.filter(i => i.kitchenStatus === 'READY').length;
    const totalItemCount = order.items.length;
    return {
      id: t.id,
      ticketCode: t.ticket_code,
      orderId: order.id,
      orderCode: order.orderCode,
      tableId: order.tableId,
      tableName: order.tableName,
      status: t.status,
      orderNote: order.note,
      items: order.items,
      allItemsReady: totalItemCount > 0 && readyItemCount === totalItemCount,
      readyItemCount,
      totalItemCount,
      createdAt: t.created_at,
      startedAt: t.started_at,
      readyAt: t.ready_at,
    };
  }

  async snapshot(): Promise<SimSnapshot> {
    return this.runSerialized(async () => {
      const customerSession = await this.ensureCustomerSessionRow();

      const shiftRows = await this.db.getAllAsync<{
        id: string;
        shift_code: string;
        shift_number: number;
        status: 'OPEN' | 'CLOSED';
        opening_cash: number;
        expected_cash: number | null;
        actual_cash: number | null;
        variance: number | null;
        close_reason: string | null;
        opened_by: SimRole;
        operator_name: string | null;
        closed_by: SimRole | null;
        opened_at: number;
        closed_at: number | null;
      }>('SELECT * FROM sim_shifts ORDER BY shift_number DESC');

      const shifts: SimShift[] = [];
      for (const s of shiftRows) {
        const cashSales = await this.shiftCashSales(s.id);
        const expectedCash = s.expected_cash ?? s.opening_cash + cashSales;
        shifts.push({
          id: s.id,
          shiftCode: s.shift_code,
          shiftNumber: s.shift_number,
          status: s.status,
          openingCash: s.opening_cash,
          cashSales,
          expectedCash,
          actualCash: s.actual_cash,
          variance: s.variance,
          closeReason: s.close_reason,
          openedBy: s.opened_by,
          operatorName: s.operator_name ?? 'Kasir QA',
          closedBy: s.closed_by ?? null,
          openedAt: s.opened_at,
          closedAt: s.closed_at,
        });
      }
      const activeShift = shifts.find(s => s.status === 'OPEN') ?? null;

      // UI list keeps recent 200 orders while guaranteeing active orders & active customer session orders are never hidden.
      const orderIdRows = await this.db.getAllAsync<{ id: string }>(
        `SELECT id FROM sim_orders
         WHERE status NOT IN ('PAID','CANCELLED')
            OR customer_session_id = ?
            OR id IN (SELECT id FROM sim_orders ORDER BY created_at DESC LIMIT 200)
         ORDER BY created_at DESC`,
        customerSession.sessionId,
      );
      const orders: SimOrder[] = [];
      for (const r of orderIdRows) {
        orders.push(await this.loadOrder(r.id));
      }

      const ticketIdRows = await this.db.getAllAsync<{ id: string }>(
        "SELECT id FROM sim_kitchen_tickets WHERE status != 'CANCELLED' ORDER BY created_at ASC LIMIT 200",
      );
      const tickets: SimKitchenTicket[] = [];
      for (const r of ticketIdRows) {
        tickets.push(await this.loadTicket(r.id));
      }

      const heldRows = await this.db.getAllAsync<{
        id: string;
        label: string;
        table_id: string | null;
        note: string;
        lines_json: string;
        created_at: number;
      }>('SELECT * FROM sim_held_carts ORDER BY created_at DESC');
      const heldCarts: SimHeldCart[] = heldRows.map(h => {
        const lines = JSON.parse(h.lines_json) as PricedLine[];
        return {
          id: h.id,
          label: h.label,
          tableId: h.table_id,
          note: h.note,
          lines,
          totals: calculateOrderTotals(lines, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps),
          createdAt: h.created_at,
        };
      });

      const reqRows = await this.db.getAllAsync<{
        id: string;
        table_id: string;
        table_name: string;
        order_id: string | null;
        order_code: string | null;
        kind: ServiceRequestKind;
        note: string;
        status: ServiceRequestStatus;
        created_at: number;
        resolved_at: number | null;
      }>("SELECT * FROM sim_service_requests ORDER BY CASE WHEN status = 'OPEN' THEN 0 ELSE 1 END, created_at DESC LIMIT 100");
      const serviceRequests: SimServiceRequest[] = reqRows.map(r => ({
        id: r.id,
        tableId: r.table_id,
        tableName: r.table_name,
        orderId: r.order_id,
        orderCode: r.order_code,
        kind: r.kind,
        note: r.note,
        status: r.status,
        createdAt: r.created_at,
        resolvedAt: r.resolved_at,
      }));

      const approvalRows = await this.db.getAllAsync<{
        id: string;
        order_id: string;
        order_code: string;
        kind: ApprovalKind;
        requested_by: SimRole;
        amount: number;
        reason: string;
        status: ApprovalStatus;
        decided_by: SimRole | null;
        created_at: number;
        decided_at: number | null;
      }>("SELECT * FROM sim_approvals ORDER BY CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END, created_at DESC LIMIT 50");
      const approvals: SimApproval[] = approvalRows.map(a => ({
        id: a.id,
        orderId: a.order_id,
        orderCode: a.order_code,
        kind: a.kind,
        requestedBy: a.requested_by,
        amount: a.amount,
        reason: a.reason,
        status: a.status,
        decidedBy: a.decided_by,
        createdAt: a.created_at,
        decidedAt: a.decided_at,
      }));

      const auditRows = await this.db.getAllAsync<{
        id: number;
        actor_role: SimRole;
        action: string;
        entity_type: string;
        entity_id: string;
        summary: string;
        outcome: 'SUCCESS' | 'DENIED' | null;
        metadata_json: string | null;
        created_at: number;
      }>('SELECT * FROM sim_audit_events ORDER BY id DESC LIMIT 60');
      const auditEvents: SimAuditEvent[] = auditRows.map(e => ({
        id: e.id,
        actorRole: e.actor_role,
        action: e.action,
        entityType: e.entity_type,
        entityId: e.entity_id,
        summary: e.summary,
        outcome: e.outcome ?? 'SUCCESS',
        metadata: e.metadata_json ? (JSON.parse(e.metadata_json) as Record<string, unknown>) : null,
        createdAt: e.created_at,
      }));

      const activeOrders = orders.filter(o => !['PAID', 'CANCELLED'].includes(o.status));
      const openReqs = serviceRequests.filter(r => r.status === 'OPEN');

      const tables: SimTableStatus[] = SIM_TABLES.map(t => {
        const tOrders = activeOrders.filter(o => o.tableId === t.id);
        const tReqs = openReqs.filter(r => r.tableId === t.id);
        const oldestActiveOrderAt = tOrders.length > 0 ? Math.min(...tOrders.map(o => o.createdAt)) : null;
        return {
          ...t,
          occupied: tOrders.length > 0,
          activeOrderCount: tOrders.length,
          activeTotal: tOrders.reduce((s, o) => s + o.totals.total, 0),
          pendingRequests: tReqs.length,
          oldestActiveOrderAt,
        };
      });

      // CP28: Authoritative SQL aggregation over ALL historical rows (never truncated by UI pagination limits).
      const paidAgg = await this.db.getFirstAsync<{
        paid_count: number;
        total_subtotal: number;
        total_discount: number;
        total_service: number;
        total_tax: number;
        gross_receipts: number;
      }>(
        `SELECT
           COUNT(*) AS paid_count,
           COALESCE(SUM(subtotal), 0) AS total_subtotal,
           COALESCE(SUM(discount), 0) AS total_discount,
           COALESCE(SUM(service), 0) AS total_service,
           COALESCE(SUM(tax), 0) AS total_tax,
           COALESCE(SUM(total), 0) AS gross_receipts
         FROM sim_orders
         WHERE status = 'PAID'`,
      );
      const cancelAgg = await this.db.getFirstAsync<{ cancelled_count: number }>(
        "SELECT COUNT(*) AS cancelled_count FROM sim_orders WHERE status = 'CANCELLED'",
      );
      const payAgg = await this.db.getFirstAsync<{
        pay_count: number;
        pay_total: number;
        cash_tendered: number;
        change_returned: number;
      }>(
        `SELECT
           COUNT(*) AS pay_count,
           COALESCE(SUM(amount_due), 0) AS pay_total,
           COALESCE(SUM(cash_received), 0) AS cash_tendered,
           COALESCE(SUM(change_amount), 0) AS change_returned
         FROM sim_payments`,
      );
      const bestSellerRows = await this.db.getAllAsync<{
        item_id: string;
        name: string;
        qty_sold: number;
        gross_revenue: number;
      }>(
        `SELECT
           oi.item_id AS item_id,
           oi.name AS name,
           COALESCE(SUM(oi.qty), 0) AS qty_sold,
           COALESCE(SUM(oi.line_total), 0) AS gross_revenue
         FROM sim_order_items oi
         INNER JOIN sim_orders o ON o.id = oi.order_id
         WHERE o.status = 'PAID'
         GROUP BY oi.item_id, oi.name
         ORDER BY qty_sold DESC, gross_revenue DESC`,
      );
      const bestSellers: OwnerProductMetric[] = bestSellerRows.map(r => ({
        itemId: r.item_id,
        name: r.name,
        qtySold: r.qty_sold,
        grossRevenue: r.gross_revenue,
      }));

      const paidOrderCount = paidAgg?.paid_count ?? 0;
      const cancelledOrderCount = cancelAgg?.cancelled_count ?? 0;
      const grossReceipts = paidAgg?.gross_receipts ?? 0;
      const totalSubtotal = paidAgg?.total_subtotal ?? 0;
      const totalService = paidAgg?.total_service ?? 0;
      const totalTax = paidAgg?.total_tax ?? 0;
      const totalDiscount = paidAgg?.total_discount ?? 0;
      const totalCashTendered = payAgg?.cash_tendered ?? 0;
      const totalChangeReturned = payAgg?.change_returned ?? 0;
      const netCashMovement = totalCashTendered - totalChangeReturned;

      // CP28: Explicit business-date boundary [dayStartMs, dayEndMs) for Manager "today" metrics.
      const { businessDate, dayStartMs, dayEndMs } = businessDateWindow(this.now());
      const todayPaidAgg = await this.db.getFirstAsync<{ paid_count: number; gross_receipts: number }>(
        `SELECT
           COUNT(*) AS paid_count,
           COALESCE(SUM(o.total), 0) AS gross_receipts
         FROM sim_orders o
         LEFT JOIN sim_payments p ON p.order_id = o.id
         WHERE o.status = 'PAID'
           AND COALESCE(p.paid_at, o.updated_at) >= ?
           AND COALESCE(p.paid_at, o.updated_at) < ?`,
        dayStartMs,
        dayEndMs,
      );
      const todayCancelAgg = await this.db.getFirstAsync<{ cancelled_count: number }>(
        `SELECT COUNT(*) AS cancelled_count
         FROM sim_orders
         WHERE status = 'CANCELLED' AND updated_at >= ? AND updated_at < ?`,
        dayStartMs,
        dayEndMs,
      );
      const todayGrossReceipts = todayPaidAgg?.gross_receipts ?? 0;

      const managerOverview: ManagerOverview = {
        businessDate,
        activeShift,
        occupiedTables: tables.filter(t => t.occupied).length,
        totalTables: tables.length,
        pendingConfirmations: activeOrders.filter(o => o.status === 'PENDING_CONFIRMATION').length,
        kitchenQueued: tickets.filter(t => t.status === 'QUEUED').length,
        kitchenPreparing: tickets.filter(t => t.status === 'PREPARING').length,
        readyToServe: activeOrders.filter(o => o.status === 'READY_TO_SERVE').length,
        billRequested: activeOrders.filter(o => o.status === 'BILL_REQUESTED').length,
        openServiceRequests: openReqs.length,
        pendingApprovals: approvals.filter(a => a.status === 'PENDING').length,
        todayPaidOrders: todayPaidAgg?.paid_count ?? 0,
        todayCancelledOrders: todayCancelAgg?.cancelled_count ?? 0,
        todayGrossReceipts,
        todayRevenue: todayGrossReceipts,
      };

      const ownerReport: OwnerReport = {
        grossReceipts,
        totalRevenue: grossReceipts,
        totalSubtotal,
        totalService,
        totalTax,
        totalDiscount,
        netCashMovement,
        totalCashTendered,
        totalChangeReturned,
        paidOrderCount,
        cancelledOrderCount,
        closedShiftCount: shifts.filter(s => s.status === 'CLOSED').length,
        activeShiftCount: shifts.filter(s => s.status === 'OPEN').length,
        averageOrderValue: paidOrderCount > 0 ? Math.round(grossReceipts / paidOrderCount) : 0,
        cashPaymentTotal: payAgg?.pay_total ?? 0,
        cashPaymentCount: payAgg?.pay_count ?? 0,
        bestSellers,
        shifts,
      };

      return {
        customerSession,
        activeShift,
        shifts,
        tables,
        orders,
        tickets,
        heldCarts,
        serviceRequests,
        approvals,
        auditEvents,
        managerOverview,
        ownerReport,
      };
    });
  }
}
