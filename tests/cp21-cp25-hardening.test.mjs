import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { RestaurantSimEngine } from '../rc114/app/apps/mobile/src/sim-engine.ts';

function openSim(file, startMs = 1_766_649_600_000) {
  const db = new DatabaseSync(file);
  const driver = {
    execAsync: async sql => {
      db.exec(sql);
    },
    runAsync: async (sql, ...params) => db.prepare(sql).run(...params),
    getFirstAsync: async (sql, ...params) => db.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql, ...params) => db.prepare(sql).all(...params),
    closeAsync: async () => db.close(),
  };
  let tick = startMs;
  const engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'),
    db: driver,
    id: randomUUID,
    now: () => (tick += 1000),
  });
  return { db, engine };
}

test('CP22: owner-confirmed 2-transaction physical QA fixture produces exact combined financial state & survives restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-cp22-'));
  const file = join(dir, 'cp22.db');
  try {
    let { db, engine } = openSim(file);
    await engine.init();

    // --- Transaction 1: Dine-in (SHF-001, Meja 02, TVR-0001, STR-0001) ---
    const sh1 = await engine.openShift({ actorRole: 'cashier', openingCash: 500_000, operatorName: 'Kasir Pagi' });
    assert.equal(sh1.shiftCode, 'SHF-001');

    const session1 = await engine.updateCustomerSession({ tableId: 't2' });
    const o1 = await engine.createOrder({
      actorRole: 'customer',
      source: 'CUSTOMER',
      tableId: 't2',
      customerSessionId: session1.sessionId,
      selections: [
        { itemId: 'rice', qty: 1 },
        { itemId: 'tea', qty: 1 },
      ],
    });
    assert.equal(o1.orderCode, 'TVR-0001');
    assert.equal(o1.totals.subtotal, 50_000);
    assert.equal(o1.totals.service, 2_500);
    assert.equal(o1.totals.tax, 5_250);
    assert.equal(o1.totals.total, 57_750);

    await engine.confirmOrder({ actorRole: 'waiter', orderId: o1.id });
    const t1 = (await engine.snapshot()).tickets[0];
    const started1 = await engine.startKitchenPrep({ actorRole: 'kitchen', ticketId: t1.id });
    // Timer stability (CP21 KDS-02): createdAt must remain unchanged after startKitchenPrep
    assert.equal(started1.createdAt, t1.createdAt);
    assert.ok((started1.startedAt ?? 0) > started1.createdAt);

    for (const item of started1.items) {
      await engine.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: item.id });
    }
    await engine.completeKitchenTicket({ actorRole: 'kitchen', ticketId: t1.id });
    await engine.markOrderServed({ actorRole: 'waiter', orderId: o1.id });
    await engine.requestBill({ actorRole: 'customer', orderId: o1.id, customerSessionId: session1.sessionId });

    const paid1 = await engine.payOrder({ actorRole: 'cashier', orderId: o1.id, cashReceived: 100_000 });
    assert.equal(paid1.payment?.receiptCode, 'STR-0001');
    assert.equal(paid1.payment?.changeAmount, 42_250);

    const closed1 = await engine.closeShift({ actorRole: 'cashier', actualCash: 557_750, reason: 'Tutup shift 1 sesuai' });
    assert.equal(closed1.expectedCash, 557_750);
    assert.equal(closed1.actualCash, 557_750);
    assert.equal(closed1.variance, 0);

    // --- Transaction 2: Takeaway offline (SHF-002, TVR-0002, STR-0002, variance -425) ---
    const sh2 = await engine.openShift({ actorRole: 'cashier', openingCash: 200_000, operatorName: 'Kasir Sore' });
    assert.equal(sh2.shiftCode, 'SHF-002');

    const o2 = await engine.createOrder({
      actorRole: 'cashier',
      source: 'CASHIER',
      tableId: null,
      sendToKitchen: false,
      selections: [{ itemId: 'rice', qty: 1 }],
    });
    assert.equal(o2.orderCode, 'TVR-0002');
    assert.equal(o2.totals.subtotal, 35_000);
    assert.equal(o2.totals.service, 1_750);
    assert.equal(o2.totals.tax, 3_675);
    assert.equal(o2.totals.total, 40_425);

    // Insufficient cash of IDR 10,000 must be rejected at engine layer
    await assert.rejects(() => engine.payOrder({ actorRole: 'cashier', orderId: o2.id, cashReceived: 10_000 }), /INSUFFICIENT_CASH/);

    const paid2 = await engine.payOrder({ actorRole: 'cashier', orderId: o2.id, cashReceived: 50_000 });
    assert.equal(paid2.payment?.receiptCode, 'STR-0002');
    assert.equal(paid2.payment?.changeAmount, 9_575);

    // Non-zero variance requires meaningful reason (>= 5 chars)
    await assert.rejects(
      () => engine.closeShift({ actorRole: 'cashier', actualCash: 240_000, reason: 'ok' }),
      /CLOSE_REASON_REQUIRED|VARIANCE_REASON_REQUIRED/,
    );
    const closed2 = await engine.closeShift({ actorRole: 'cashier', actualCash: 240_000, reason: 'QA selisih kas' });
    assert.equal(closed2.expectedCash, 240_425);
    assert.equal(closed2.actualCash, 240_000);
    assert.equal(closed2.variance, -425);
    assert.equal(closed2.closeReason, 'QA selisih kas');

    // Simulate offline force-stop & restart
    db.close();
    ({ db, engine } = openSim(file));
    await engine.init();

    const snap = await engine.snapshot();
    const rep = snap.ownerReport;
    assert.equal(rep.paidOrderCount, 2);
    assert.equal(rep.closedShiftCount, 2);
    assert.equal(rep.activeShiftCount, 0);
    assert.equal(rep.totalSubtotal, 85_000);
    assert.equal(rep.totalService, 4_250);
    assert.equal(rep.totalTax, 8_925);
    assert.equal(rep.grossReceipts, 98_175);
    assert.equal(rep.netCashMovement, 98_175);
    assert.equal(rep.totalCashTendered, 150_000);
    assert.equal(rep.totalChangeReturned, 51_825);
    assert.equal(rep.averageOrderValue, 49_088);
    assert.equal(snap.orders.length, 2);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CP23: customer session isolation, SQLite immutability triggers, numeric bounds, and concurrent payment safety', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-cp23-'));
  const file = join(dir, 'cp23.db');
  try {
    const { db, engine } = openSim(file);
    await engine.init();

    // Negative / float / NaN / overflow numeric boundaries rejected
    await assert.rejects(() => engine.openShift({ actorRole: 'cashier', openingCash: -100 }), /INVALID_OPENING_CASH/);
    await assert.rejects(() => engine.openShift({ actorRole: 'cashier', openingCash: 100.5 }), /INVALID_OPENING_CASH/);
    await assert.rejects(() => engine.openShift({ actorRole: 'cashier', openingCash: Number.NaN }), /INVALID_OPENING_CASH/);
    await assert.rejects(() => engine.openShift({ actorRole: 'cashier', openingCash: 1e13 }), /INVALID_OPENING_CASH/);

    const sh = await engine.openShift({ actorRole: 'cashier', openingCash: 100_000 });

    // Customer A submits order at Meja 02
    const sessionA = await engine.updateCustomerSession({ tableId: 't2' });
    const oA = await engine.createOrder({
      actorRole: 'customer',
      source: 'CUSTOMER',
      tableId: 't2',
      customerSessionId: sessionA.sessionId,
      selections: [{ itemId: 'tea', qty: 1 }],
    });
    await engine.confirmOrder({ actorRole: 'waiter', orderId: oA.id });

    // Customer B arrives at Meja 02 with a different session -> sees 0 orders & cannot request bill on Customer A's order
    const visibleToA = await engine.listOrdersForCustomer({ tableId: 't2', customerSessionId: sessionA.sessionId });
    const sessionB = await engine.updateCustomerSession({ startNewSession: true });
    const visibleToB = await engine.listOrdersForCustomer({ tableId: 't2', customerSessionId: sessionB.sessionId });
    assert.equal(visibleToA.length, 1);
    assert.equal(visibleToB.length, 0);
    await assert.rejects(
      () => engine.requestBill({ actorRole: 'customer', orderId: oA.id, customerSessionId: sessionB.sessionId }),
      /CUSTOMER_SESSION_MISMATCH/,
    );

    // Concurrent duplicate payment attempts: exactly 1 succeeds, others rejected with ORDER_ALREADY_PAID
    const results = await Promise.allSettled([
      engine.payOrder({ actorRole: 'cashier', orderId: oA.id, cashReceived: 20_000, commandId: 'c-1' }),
      engine.payOrder({ actorRole: 'cashier', orderId: oA.id, cashReceived: 20_000, commandId: 'c-2' }),
      engine.payOrder({ actorRole: 'cashier', orderId: oA.id, cashReceived: 20_000, commandId: 'c-3' }),
    ]);
    const ok = results.filter(r => r.status === 'fulfilled');
    const fail = results.filter(r => r.status === 'rejected');
    assert.equal(ok.length, 1);
    assert.equal(fail.length, 2);

    // Payment immutability trigger prevents raw SQL tampering
    assert.throws(() => db.exec("UPDATE sim_payments SET amount_due = 0"), /PAYMENT_IMMUTABLE/);
    assert.throws(() => db.exec('DELETE FROM sim_payments'), /PAYMENT_IMMUTABLE/);

    // Close shift -> closed shift immutability trigger prevents tampering
    await engine.closeShift({ actorRole: 'cashier', actualCash: 100_000 + oA.totals.total, reason: 'Sesuai' });
    assert.throws(
      () => db.prepare("UPDATE sim_shifts SET actual_cash = 0 WHERE id = ?").run(sh.id),
      /CLOSED_SHIFT_IMMUTABLE/,
    );
    assert.throws(() => db.prepare('DELETE FROM sim_shifts WHERE id = ?').run(sh.id), /CLOSED_SHIFT_IMMUTABLE/);

    // Duplicate shift closure rejected
    await assert.rejects(
      () => engine.closeShift({ actorRole: 'cashier', actualCash: 100_000, reason: 'Tutup ulang' }),
      /SHIFT_NOT_OPEN/,
    );

    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CP25: non-destructive upgrade migration from CP20 SQLite schema preserves all historical transactions, receipts, shifts, and notes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-cp20-mig-'));
  const file = join(dir, 'legacy-cp20.db');
  try {
    // 1. Seed a genuine legacy CP20 database (without operator_name, closed_by, customer_session_id, outcome, metadata_json, or immutability triggers)
    const legacy = new DatabaseSync(file);
    legacy.exec(`
      CREATE TABLE sim_counters (name TEXT PRIMARY KEY, val INTEGER NOT NULL);
      CREATE TABLE sim_idempotency (command_id TEXT PRIMARY KEY, action TEXT NOT NULL, result_json TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE sim_shifts (
        id TEXT PRIMARY KEY, shift_code TEXT NOT NULL UNIQUE, shift_number INTEGER NOT NULL UNIQUE,
        status TEXT NOT NULL, opening_cash INTEGER NOT NULL, actual_cash INTEGER, expected_cash INTEGER,
        variance INTEGER, close_reason TEXT, opened_by TEXT NOT NULL, opened_at INTEGER NOT NULL, closed_at INTEGER
      );
      CREATE TABLE sim_orders (
        id TEXT PRIMARY KEY, order_code TEXT NOT NULL UNIQUE, shift_id TEXT NOT NULL, source TEXT NOT NULL,
        table_id TEXT, table_name TEXT, customer_name TEXT, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL,
        subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, net INTEGER NOT NULL, service_bps INTEGER NOT NULL,
        service INTEGER NOT NULL, tax_bps INTEGER NOT NULL, tax INTEGER NOT NULL, total INTEGER NOT NULL,
        cancel_reason TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE sim_order_items (
        id TEXT PRIMARY KEY, order_id TEXT NOT NULL, item_id TEXT NOT NULL, sku TEXT NOT NULL, name TEXT NOT NULL,
        variant_id TEXT, variant_name TEXT, option_ids_json TEXT NOT NULL, option_names_json TEXT NOT NULL,
        qty INTEGER NOT NULL, unit_price INTEGER NOT NULL, modifier_price INTEGER NOT NULL, line_total INTEGER NOT NULL,
        note TEXT NOT NULL DEFAULT '', kitchen_status TEXT NOT NULL
      );
      CREATE TABLE sim_kitchen_tickets (
        id TEXT PRIMARY KEY, ticket_code TEXT NOT NULL UNIQUE, order_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL, created_at INTEGER NOT NULL, started_at INTEGER, ready_at INTEGER
      );
      CREATE TABLE sim_payments (
        id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, shift_id TEXT NOT NULL, receipt_code TEXT NOT NULL UNIQUE,
        method TEXT NOT NULL, amount_due INTEGER NOT NULL, cash_received INTEGER NOT NULL, change_amount INTEGER NOT NULL, paid_at INTEGER NOT NULL
      );
      CREATE TABLE sim_held_carts (id TEXT PRIMARY KEY, label TEXT NOT NULL, table_id TEXT, note TEXT NOT NULL DEFAULT '', lines_json TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE sim_service_requests (id TEXT PRIMARY KEY, table_id TEXT NOT NULL, table_name TEXT NOT NULL, order_id TEXT, order_code TEXT, kind TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_at INTEGER NOT NULL, resolved_at INTEGER);
      CREATE TABLE sim_approvals (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, order_code TEXT NOT NULL, kind TEXT NOT NULL, requested_by TEXT NOT NULL, amount INTEGER NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL, decided_by TEXT, created_at INTEGER NOT NULL, decided_at INTEGER);
      CREATE TABLE sim_audit_events (id INTEGER PRIMARY KEY AUTOINCREMENT, actor_role TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, summary TEXT NOT NULL, created_at INTEGER NOT NULL);

      INSERT INTO sim_counters VALUES ('shift', 2), ('order', 2), ('receipt', 2), ('ticket', 1);
      INSERT INTO sim_shifts VALUES ('sh1', 'SHF-001', 1, 'CLOSED', 500000, 557750, 557750, 0, 'Sesuai', 'cashier', 1766640000000, 1766641000000);
      INSERT INTO sim_shifts VALUES ('sh2', 'SHF-002', 2, 'CLOSED', 200000, 240000, 240425, -425, 'QA selisih kas', 'cashier', 1766642000000, 1766643000000);
      INSERT INTO sim_orders VALUES ('o1', 'TVR-0001', 'sh1', 'CUSTOMER', 't2', 'Meja 02', NULL, '', 'PAID', 50000, 0, 50000, 500, 2500, 1000, 5250, 57750, NULL, 1766640100000, 1766640500000);
      INSERT INTO sim_orders VALUES ('o2', 'TVR-0002', 'sh2', 'CASHIER', NULL, NULL, NULL, '', 'PAID', 35000, 0, 35000, 500, 1750, 1000, 3675, 40425, NULL, 1766642100000, 1766642500000);
      INSERT INTO sim_order_items VALUES ('i1', 'o1', 'rice', 'NSG01', 'Nasi Goreng', NULL, NULL, '[]', '[]', 1, 35000, 0, 35000, '', 'READY');
      INSERT INTO sim_order_items VALUES ('i2', 'o1', 'tea', 'TEH01', 'Es Teh', NULL, NULL, '[]', '[]', 1, 15000, 0, 15000, '', 'READY');
      INSERT INTO sim_order_items VALUES ('i3', 'o2', 'rice', 'NSG01', 'Nasi Goreng', NULL, NULL, '[]', '[]', 1, 35000, 0, 35000, '', 'READY');
      INSERT INTO sim_payments VALUES ('p1', 'o1', 'sh1', 'STR-0001', 'CASH', 57750, 100000, 42250, 1766640500000);
      INSERT INTO sim_payments VALUES ('p2', 'o2', 'sh2', 'STR-0002', 'CASH', 40425, 50000, 9575, 1766642500000);
      INSERT INTO sim_audit_events(actor_role, action, entity_type, entity_id, summary, created_at) VALUES ('cashier', 'SHIFT_CLOSED', 'shift', 'SHF-002', 'QA selisih kas', 1766643000000);
    `);
    legacy.close();

    // 2. Open with CP25 engine and run non-destructive migration
    const { db, engine } = openSim(file);
    await engine.init();

    const snap = await engine.snapshot();
    assert.equal(snap.ownerReport.paidOrderCount, 2);
    assert.equal(snap.ownerReport.grossReceipts, 98_175);
    assert.equal(snap.ownerReport.totalSubtotal, 85_000);
    assert.equal(snap.ownerReport.totalService, 4_250);
    assert.equal(snap.ownerReport.totalTax, 8_925);
    assert.equal(snap.shifts.find(s => s.shiftCode === 'SHF-002')?.variance, -425);
    assert.equal(snap.shifts.find(s => s.shiftCode === 'SHF-002')?.closeReason, 'QA selisih kas');
    assert.equal(snap.orders.find(o => o.orderCode === 'TVR-0001')?.payment?.receiptCode, 'STR-0001');
    assert.equal(snap.orders.find(o => o.orderCode === 'TVR-0002')?.payment?.receiptCode, 'STR-0002');

    // Immutability triggers are now enforced on migrated legacy records
    assert.throws(() => db.exec("UPDATE sim_shifts SET variance = 0 WHERE shift_code = 'SHF-002'"), /CLOSED_SHIFT_IMMUTABLE/);
    assert.throws(() => db.exec("DELETE FROM sim_payments WHERE receipt_code = 'STR-0001'"), /PAYMENT_IMMUTABLE/);

    // Can seamlessly start SHF-003 after migration
    const sh3 = await engine.openShift({ actorRole: 'cashier', openingCash: 300_000, operatorName: 'Kasir Baru' });
    assert.equal(sh3.shiftCode, 'SHF-003');
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CP21/CP22: UI source verifies StatusBar contrast, CurrencyInput, ConfirmDialog, and final receipt labeling', () => {
  const dsSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/design-system.tsx', import.meta.url), 'utf8');
  const appSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/sim-app.tsx', import.meta.url), 'utf8');
  const ownerSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/sim-owner.tsx', import.meta.url), 'utf8');

  assert.match(dsSrc, /from 'expo-status-bar'/);
  assert.match(dsSrc, /export function CurrencyInput/);
  assert.match(dsSrc, /export function ConfirmDialog/);
  assert.match(dsSrc, /Total Pembayaran/);
  assert.match(appSrc, /ScreenStatusBar tone=\{role === 'customer' \? 'light-bg' : 'dark-bg'\}/);
  assert.match(ownerSrc, /GROSS RECEIPTS/i);
  assert.match(ownerSrc, /PBJT\/PB1/);
});
