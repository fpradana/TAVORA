import { createHash } from 'node:crypto';
// CP26-CP30 Regression Test Suite:
// - CP26: Durable customer session lifecycle (survives role switching & force-stop/restart, isolates table switch & new guest)
// - CP27: Order/kitchen/bill/idempotency lifecycle consistency
// - CP28: >200 orders SQL financial aggregation (no truncation), Manager business-date boundary,
//         cashier void approval enforcement, locked-order approval rejection, legacy-order session ownership
// - CP29: Native UI source checks for durable session wiring, stable commandId refs, and tap guards

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { RestaurantSimEngine } from '../rc114/app/apps/mobile/src/sim-engine.ts';

function openFileDriver(dbPath) {
  const raw = new DatabaseSync(dbPath);
  raw.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, ...params) {
      return raw.prepare(sql).run(...params);
    },
    async getFirstAsync(sql, ...params) {
      return raw.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql, ...params) {
      return raw.prepare(sql).all(...params);
    },
    async closeAsync() {
      raw.close();
    },
  };
}

function makeTempDb(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  return { dir, dbPath: path.join(dir, 'sim.db') };
}

test('CP26: customer session survives role switching & restart, rotates on table switch or new guest', async () => {
  const { dir, dbPath } = makeTempDb('tavora-cp26-sess-');
  try {
    let driver = openFileDriver(dbPath);
    let engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'), db: driver, id: () => crypto.randomUUID() });
    await engine.init();
    await engine.openShift({ actorRole: 'cashier', openingCash: 500000, operatorName: 'Kasir CP26' });

    const initial = await engine.getCustomerSession();
    assert.ok(initial.sessionId.startsWith('sess-'));

    // Update customer name without rotating session
    const named = await engine.updateCustomerSession({ customerName: 'Budi' });
    assert.equal(named.sessionId, initial.sessionId);
    assert.equal(named.tableId, initial.tableId);
    assert.equal(named.customerName, 'Budi');

    // Submit order under active session
    const order1 = await engine.createOrder({
      actorRole: 'customer',
      source: 'CUSTOMER',
      tableId: named.tableId,
      customerName: named.customerName,
      customerSessionId: named.sessionId,
      selections: [{ itemId: 'rice', qty: 1, variantId: null, optionIds: [] }],
      commandId: 'cp26-ord-1',
    });

    // Simulate role switch (Waiter confirms -> Kitchen prepares) + full force-stop/restart
    await engine.confirmOrder({ actorRole: 'waiter', orderId: order1.id });
    await driver.closeAsync();

    driver = openFileDriver(dbPath);
    engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'), db: driver, id: () => crypto.randomUUID() });
    await engine.init();

    const snapAfterRestart = await engine.snapshot();
    assert.equal(snapAfterRestart.customerSession.sessionId, initial.sessionId);
    assert.equal(snapAfterRestart.customerSession.tableId, initial.tableId);
    assert.equal(snapAfterRestart.customerSession.customerName, 'Budi');

    const myOrdersAfterRestart = await engine.listOrdersForCustomer({
      tableId: snapAfterRestart.customerSession.tableId,
      customerSessionId: snapAfterRestart.customerSession.sessionId,
    });
    assert.equal(myOrdersAfterRestart.length, 1);
    assert.equal(myOrdersAfterRestart[0].orderCode, order1.orderCode);
    assert.equal(myOrdersAfterRestart[0].status, 'IN_KITCHEN');

    // Explicitly starting a new guest session rotates sessionId and isolates prior order
    const newGuest = await engine.updateCustomerSession({ startNewSession: true });
    assert.notEqual(newGuest.sessionId, initial.sessionId);
    assert.equal(newGuest.tableId, initial.tableId);
    assert.equal(newGuest.customerName, '');

    const isolatedOrders = await engine.listOrdersForCustomer({
      tableId: newGuest.tableId,
      customerSessionId: newGuest.sessionId,
    });
    assert.equal(isolatedOrders.length, 0);

    // Switching to another table rotates sessionId again and cannot expose prior table orders
    const switched = await engine.updateCustomerSession({ tableId: 't2', customerName: 'Siti' });
    assert.notEqual(switched.sessionId, newGuest.sessionId);
    assert.equal(switched.tableId, 't2');
    assert.equal(switched.customerName, 'Siti');

    // Switching back to original table creates yet another fresh session (never leaks Guest 1 history)
    const backToT1 = await engine.updateCustomerSession({ tableId: initial.tableId });
    assert.notEqual(backToT1.sessionId, initial.sessionId);
    assert.notEqual(backToT1.sessionId, switched.sessionId);
    const leaked = await engine.listOrdersForCustomer({
      tableId: backToT1.tableId,
      customerSessionId: backToT1.sessionId,
    });
    assert.equal(leaked.length, 0);

    await driver.closeAsync();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CP27 & CP28: customer bill/assistance session ownership (incl. legacy NULL session), void approval, locked approval rejection', async () => {
  const { dir, dbPath } = makeTempDb('tavora-cp27-28-');
  try {
    const driver = openFileDriver(dbPath);
    const engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'), db: driver, id: () => crypto.randomUUID() });
    await engine.init();
    await engine.openShift({ actorRole: 'cashier', openingCash: 300000 });

    const sessA = await engine.updateCustomerSession({ tableId: 't2' });
    const orderA = await engine.createOrder({
      actorRole: 'customer',
      source: 'CUSTOMER',
      tableId: 't2',
      customerSessionId: sessA.sessionId,
      selections: [{ itemId: 'rice', qty: 1, variantId: null, optionIds: [] }],
      commandId: 'cp27-ord-a',
    });

    // Bill request before confirmation is rejected
    await assert.rejects(
      () => engine.requestBill({ actorRole: 'customer', orderId: orderA.id, customerSessionId: sessA.sessionId }),
      /INVALID_BILL_REQUEST/,
    );

    await engine.confirmOrder({ actorRole: 'waiter', orderId: orderA.id });

    // Wrong session cannot request bill or assistance for orderA
    await assert.rejects(
      () => engine.requestBill({ actorRole: 'customer', orderId: orderA.id, customerSessionId: 'sess-other' }),
      /CUSTOMER_SESSION_MISMATCH/,
    );
    await assert.rejects(
      () => engine.requestAssistance({ actorRole: 'customer', tableId: 't2', orderId: orderA.id, customerSessionId: 'sess-other', note: 'Hijack' }),
      /CUSTOMER_SESSION_MISMATCH/,
    );

    // Legacy order (NULL customer_session_id) MUST also reject customer bill & assistance
    const staffOrder = await engine.createOrder({
      actorRole: 'waiter',
      source: 'WAITER',
      tableId: 't2',
      selections: [{ itemId: 'tea', qty: 1, variantId: null, optionIds: [] }],
      commandId: 'cp28-legacy-null',
    });
    assert.equal(staffOrder.customerSessionId, null);
    await assert.rejects(
      () => engine.requestBill({ actorRole: 'customer', orderId: staffOrder.id, customerSessionId: sessA.sessionId }),
      /CUSTOMER_SESSION_MISMATCH/,
    );
    await assert.rejects(
      () => engine.requestAssistance({ actorRole: 'customer', tableId: 't2', orderId: staffOrder.id, customerSessionId: sessA.sessionId, note: 'Test' }),
      /CUSTOMER_SESSION_MISMATCH/,
    );

    // Legitimate owner session can request bill; repeated call is idempotent without duplicate OPEN BILL requests
    await engine.requestBill({ actorRole: 'customer', orderId: orderA.id, customerSessionId: sessA.sessionId });
    await engine.requestBill({ actorRole: 'customer', orderId: orderA.id, customerSessionId: sessA.sessionId });
    const billReqs = (await engine.snapshot()).serviceRequests.filter(r => r.orderId === orderA.id && r.kind === 'BILL' && r.status === 'OPEN');
    assert.equal(billReqs.length, 1);

    // CP28 #3: Cashier cannot bypass supervisor approval to cancel a confirmed/in-kitchen order
    await assert.rejects(
      () => engine.cancelOrder({ actorRole: 'cashier', orderId: staffOrder.id, reason: 'Coba bypass' }),
      /VOID_REQUIRES_APPROVAL/,
    );

    // Cashier requests VOID_ORDER approval -> Manager approves -> order cancelled & service requests resolved
    const voidApproval = await engine.requestApproval({
      actorRole: 'cashier',
      orderId: staffOrder.id,
      kind: 'VOID_ORDER',
      amount: staffOrder.totals.subtotal,
      reason: 'Tamu batal pesan',
    });
    const approvedVoid = await engine.decideApproval({ actorRole: 'manager', approvalId: voidApproval.id, approve: true });
    assert.equal(approvedVoid.status, 'APPROVED');
    const cancelledStaff = (await engine.snapshot()).orders.find(o => o.id === staffOrder.id);
    assert.equal(cancelledStaff?.status, 'CANCELLED');

    // CP28 #4: Approval cannot be marked APPROVED when underlying order is already PAID (locked)
    const discountReq = await engine.requestApproval({
      actorRole: 'cashier',
      orderId: orderA.id,
      kind: 'DISCOUNT',
      amount: 5000,
      reason: 'Diskon promo',
    });
    // Pay orderA before manager decides
    await engine.payOrder({ actorRole: 'cashier', orderId: orderA.id, cashReceived: 60000, commandId: 'cp28-pay-a' });
    // Attempting to approve must throw ORDER_LOCKED and keep approval PENDING (rolled back)
    await assert.rejects(
      () => engine.decideApproval({ actorRole: 'manager', approvalId: discountReq.id, approve: true }),
      /ORDER_LOCKED/,
    );
    const stillPending = (await engine.snapshot()).approvals.find(a => a.id === discountReq.id);
    assert.equal(stillPending?.status, 'PENDING');
    // Manager can still reject the stale approval cleanly
    const rejectedStale = await engine.decideApproval({ actorRole: 'manager', approvalId: discountReq.id, approve: false });
    assert.equal(rejectedStale.status, 'REJECTED');

    await driver.closeAsync();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CP28: Owner financial totals are NOT truncated beyond 200 orders & Manager today respects explicit businessDate', async () => {
  const { dir, dbPath } = makeTempDb('tavora-cp28-200plus-');
  try {
    const driver = openFileDriver(dbPath);
    const day1 = new Date(2026, 11, 24, 14, 0, 0, 0).getTime(); // Dec 24, 2026
    const day2 = new Date(2026, 11, 25, 11, 0, 0, 0).getTime(); // Dec 25, 2026
    let clock = day1;
    const engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'),
      db: driver,
      id: () => crypto.randomUUID(),
      now: () => clock,
    });
    await engine.init();
    await engine.openShift({ actorRole: 'cashier', openingCash: 100000 });

    // Create & pay 210 orders on Day 1 (Es Teh: Rp15.000 + Service 750 + Tax 1.575 = Rp17.325 each)
    for (let i = 0; i < 210; i++) {
      clock = day1 + i * 1000;
      const ord = await engine.createOrder({
        actorRole: 'cashier',
        source: 'CASHIER',
        selections: [{ itemId: 'tea', qty: 1, variantId: null, optionIds: [] }],
        sendToKitchen: false,
        commandId: `d1-ord-${i}`,
      });
      await engine.payOrder({
        actorRole: 'cashier',
        orderId: ord.id,
        cashReceived: 20000,
        commandId: `d1-pay-${i}`,
      });
    }

    // Also cancel 1 order on Day 1
    clock = day1 + 300000;
    const d1Cancel = await engine.createOrder({
      actorRole: 'cashier',
      source: 'CASHIER',
      selections: [{ itemId: 'tea', qty: 1, variantId: null, optionIds: [] }],
      sendToKitchen: false,
    });
    await engine.cancelOrder({ actorRole: 'manager', orderId: d1Cancel.id, reason: 'Batal hari 1' });

    // Now move clock to Day 2 and create & pay 5 orders (Nasi Goreng: Rp35.000 + Service 1.750 + Tax 3.675 = Rp40.425 each)
    for (let i = 0; i < 5; i++) {
      clock = day2 + i * 1000;
      const ord = await engine.createOrder({
        actorRole: 'cashier',
        source: 'CASHIER',
        selections: [{ itemId: 'rice', qty: 1, variantId: null, optionIds: [] }],
        sendToKitchen: false,
        commandId: `d2-ord-${i}`,
      });
      await engine.payOrder({
        actorRole: 'cashier',
        orderId: ord.id,
        cashReceived: 50000,
        commandId: `d2-pay-${i}`,
      });
    }

    const snap = await engine.snapshot();

    // UI orders list stays bounded to 200 recent orders, while Owner aggregates ALL 215 paid orders
    assert.equal(snap.orders.length, 200);
    assert.equal(snap.ownerReport.paidOrderCount, 215);
    assert.equal(snap.ownerReport.cancelledOrderCount, 1);

    const expectedSubtotal = 210 * 15000 + 5 * 35000;
    const expectedService = 210 * 750 + 5 * 1750;
    const expectedTax = 210 * 1575 + 5 * 3675;
    const expectedGross = 210 * 17325 + 5 * 40425;
    assert.equal(snap.ownerReport.totalSubtotal, expectedSubtotal);
    assert.equal(snap.ownerReport.totalService, expectedService);
    assert.equal(snap.ownerReport.totalTax, expectedTax);
    assert.equal(snap.ownerReport.grossReceipts, expectedGross);
    assert.equal(snap.ownerReport.netCashMovement, expectedGross);
    assert.equal(snap.ownerReport.cashPaymentCount, 215);
    assert.equal(snap.ownerReport.bestSellers[0]?.itemId, 'tea');
    assert.equal(snap.ownerReport.bestSellers[0]?.qtySold, 210);

    // Manager "today" reflects ONLY Day 2 (businessDate = 2026-12-25): 5 paid, 0 cancelled, Rp202.125
    assert.equal(snap.managerOverview.businessDate, '2026-12-25');
    assert.equal(snap.managerOverview.todayPaidOrders, 5);
    assert.equal(snap.managerOverview.todayCancelledOrders, 0);
    assert.equal(snap.managerOverview.todayGrossReceipts, 5 * 40425);
    assert.equal(snap.managerOverview.todayRevenue, 5 * 40425);

    await driver.closeAsync();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CP29: UI source checks for durable customer session, stable commandIds, tap guards & void approval flow', () => {
  const customerSrc = fs.readFileSync(path.resolve('rc114/app/apps/mobile/src/sim-customer.tsx'), 'utf8');
  const cashierSrc = fs.readFileSync(path.resolve('rc114/app/apps/mobile/src/sim-cashier.tsx'), 'utf8');
  const managerSrc = fs.readFileSync(path.resolve('rc114/app/apps/mobile/src/sim-manager.tsx'), 'utf8');

  assert.match(customerSrc, /snapshot\.customerSession/);
  assert.match(customerSrc, /submitCmdRef/);
  assert.match(customerSrc, /runGuarded/);
  assert.match(customerSrc, /Lanjutkan Sesi Ini/);
  assert.match(customerSrc, /Mulai Sesi Tamu Baru/);

  assert.match(cashierSrc, /payCmdRef/);
  assert.match(cashierSrc, /orderCmdRef/);
  assert.match(cashierSrc, /runGuarded/);
  assert.match(cashierSrc, /Ajukan Pembatalan ke Manajer/);
  assert.match(cashierSrc, /kind:\s*'VOID_ORDER'/);

  assert.match(managerSrc, /ov\.businessDate/);
});
