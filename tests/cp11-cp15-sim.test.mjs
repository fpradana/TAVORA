import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { calculate as pocCalculate } from '../rc114/app/packages/poc-core/core.js';
import {
  calculateOrderTotals,
  formatRupiah,
  parseCashAmount,
  priceSelection,
  quickCashDenominations,
  SIM_RESTAURANT,
} from '../rc114/app/apps/mobile/src/sim-catalog.ts';
import { RestaurantSimEngine } from '../rc114/app/apps/mobile/src/sim-engine.ts';

function openSim(file) {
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
  let tick = 1_766_649_600_000;
  const engine = new RestaurantSimEngine({ hash: async value => createHash('sha256').update(value).digest('hex'),
    db: driver,
    id: randomUUID,
    now: () => (tick += 1000),
  });
  return { db, engine };
}

test('CP11: integer IDR calculation matches @tavora/poc-core exactly (including owner Samsung smoke-test figures)', () => {
  const lines = [
    priceSelection({ itemId: 'rice', qty: 1 }),
    priceSelection({ itemId: 'tea', qty: 1 }),
  ];
  const simTotals = calculateOrderTotals(lines, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps);
  const pocTotals = pocCalculate(
    lines.map(l => ({ name: l.name, qty: l.qty, price: l.unitPrice, modifier: l.modifierPrice })),
    0,
    500,
    1000,
  );
  assert.equal(simTotals.subtotal, 50_000);
  assert.equal(simTotals.service, 2_500);
  assert.equal(simTotals.tax, 5_250);
  assert.equal(simTotals.total, 57_750);
  assert.equal(simTotals.total, pocTotals.total);
  assert.equal(simTotals.service, pocTotals.service);
  assert.equal(simTotals.tax, pocTotals.tax);
  assert.equal(formatRupiah(57_750), 'Rp57.750');
  assert.equal(formatRupiah(1_000_057_750), 'Rp1.000.057.750');
  assert.deepEqual(parseCashAmount('100000', 57_750), { ok: true, value: 100_000 });
  assert.equal(parseCashAmount('50000', 57_750).ok, false);
  assert.equal(quickCashDenominations(57_750)[0], 57_750);
});

test('CP15: full 17-step integrated restaurant workflow across all 6 roles + multi-shift persistence', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-sim-'));
  const file = join(dir, 'sim.db');
  try {
    let { db, engine } = openSim(file);
    await engine.init();

    // 1. Cashier opens Shift 1
    const shift1 = await engine.openShift({ actorRole: 'cashier', openingCash: 1_000_000_000, commandId: 'cmd-open-1' });
    assert.equal(shift1.shiftCode, 'SHF-001');
    assert.equal(shift1.status, 'OPEN');

    // 2-5. Customer selects Meja 02 and submits Nasi Goreng + Es Teh
    const session = await engine.updateCustomerSession({ tableId: 't2' });
    const request = {
      actorRole: 'customer',
      source: 'CUSTOMER',
      tableId: 't2',
      customerSessionId: session.sessionId,
      customerName: 'Fauzan',
      note: 'Minuman duluan',
      selections: [
        { itemId: 'rice', qty: 1, variantId: 'rice-reg', optionIds: [], note: 'Pedas sedang' },
        { itemId: 'tea', qty: 1, variantId: 'tea-iced', optionIds: ['sugar-less'] },
      ],
      commandId: 'cmd-order-1',
    };
    const order = await engine.createOrder(request);
    assert.equal(order.orderCode, 'TVR-0001');
    assert.equal(order.status, 'PENDING_CONFIRMATION');
    assert.equal(order.totals.total, 57_750);

    // Duplicate order submission with same commandId is idempotent
    const dupOrder = await engine.createOrder(request);
    assert.equal(dupOrder.id, order.id);

    // 6-7. Waiter confirms order -> sends to kitchen
    const confirmed = await engine.confirmOrder({ actorRole: 'waiter', orderId: order.id });
    assert.equal(confirmed.status, 'IN_KITCHEN');

    // 8-9. Kitchen starts prep and completes ticket
    let snap = await engine.snapshot();
    assert.equal(snap.tickets.length, 1);
    const ticket = snap.tickets[0];
    assert.equal(ticket.status, 'QUEUED');
    const started = await engine.startKitchenPrep({ actorRole: 'kitchen', ticketId: ticket.id });
    assert.equal(started.status, 'PREPARING');
    // CP21 guard: cannot complete ticket before all items are marked ready
    await assert.rejects(() => engine.completeKitchenTicket({ actorRole: 'kitchen', ticketId: ticket.id }), /KITCHEN_ITEMS_INCOMPLETE/);
    for (const item of started.items) {
      await engine.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: item.id });
    }
    const ready = await engine.completeKitchenTicket({ actorRole: 'kitchen', ticketId: ticket.id });
    assert.equal(ready.status, 'READY');

    // Waiter delivers food -> SERVED
    const served = await engine.markOrderServed({ actorRole: 'waiter', orderId: order.id });
    assert.equal(served.status, 'SERVED');

    // 10-11. Customer sees SERVED and requests bill (and requests assistance)
    await engine.requestAssistance({ actorRole: 'customer', tableId: 't2', orderId: order.id, customerSessionId: order.customerSessionId, note: 'Minta tisu' });
    const billReq = await engine.requestBill({ actorRole: 'customer', orderId: order.id, customerSessionId: order.customerSessionId });
    assert.equal(billReq.status, 'BILL_REQUESTED');

    // 12-14. Cashier completes cash payment (Rp100.000 -> change Rp42.250) and gets receipt
    const paid = await engine.payOrder({ actorRole: 'cashier', orderId: order.id, cashReceived: 100_000, commandId: 'cmd-pay-1' });
    assert.equal(paid.status, 'PAID');
    assert.equal(paid.payment?.receiptCode, 'STR-0001');
    assert.equal(paid.payment?.changeAmount, 42_250);

    // Duplicate payment with same commandId returns same payment without double-counting
    const dupPaid = await engine.payOrder({ actorRole: 'cashier', orderId: order.id, cashReceived: 100_000, commandId: 'cmd-pay-1' });
    assert.equal(dupPaid.payment?.id, paid.payment?.id);
    // Duplicate payment with new commandId is rejected
    await assert.rejects(
      () => engine.payOrder({ actorRole: 'cashier', orderId: order.id, cashReceived: 100_000, commandId: 'cmd-pay-2' }),
      /ORDER_ALREADY_PAID/,
    );

    // 15. Manager & Owner reports reflect exact actual data
    snap = await engine.snapshot();
    assert.equal(snap.managerOverview.todayPaidOrders, 1);
    assert.equal(snap.managerOverview.todayRevenue, 57_750);
    assert.equal(snap.ownerReport.totalRevenue, 57_750);
    assert.equal(snap.ownerReport.averageOrderValue, 57_750);
    assert.equal(snap.ownerReport.bestSellers.length, 2);

    // 16. Cashier closes and reconciles Shift 1 (expected 1,000,057,750, actual 1,000,057,750, variance 0)
    const closedShift1 = await engine.closeShift({
      actorRole: 'cashier',
      actualCash: 1_000_057_750,
      reason: 'Tutup shift 1 sesuai',
      commandId: 'cmd-close-1',
    });
    assert.equal(closedShift1.status, 'CLOSED');
    assert.equal(closedShift1.expectedCash, 1_000_057_750);
    assert.equal(closedShift1.variance, 0);

    // 17. Reopen SQLite (simulated app restart) and open Shift 2 without losing Shift 1 history/audit
    db.close();
    ({ db, engine } = openSim(file));
    await engine.init();

    const shift2 = await engine.openShift({ actorRole: 'cashier', openingCash: 500_000 });
    assert.equal(shift2.shiftCode, 'SHF-002');
    snap = await engine.snapshot();
    assert.equal(snap.shifts.length, 2);
    assert.equal(snap.orders.length, 1);
    assert.equal(snap.ownerReport.totalRevenue, 57_750);
    assert.ok(snap.auditEvents.length >= 8);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CP13/CP14: authoritative RBAC, held carts, approvals, and invalid transition guards', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-rbac-'));
  const file = join(dir, 'rbac.db');
  try {
    const { db, engine } = openSim(file);
    await engine.init();

    // Non-cashier cannot open shift
    await assert.rejects(() => engine.openShift({ actorRole: 'customer', openingCash: 100_000 }), /FORBIDDEN_ROLE/);
    await assert.rejects(() => engine.openShift({ actorRole: 'kitchen', openingCash: 100_000 }), /FORBIDDEN_ROLE/);
    await assert.rejects(() => engine.openShift({ actorRole: 'waiter', openingCash: 100_000 }), /FORBIDDEN_ROLE/);

    await engine.openShift({ actorRole: 'cashier', openingCash: 200_000 });
    await assert.rejects(() => engine.openShift({ actorRole: 'cashier', openingCash: 200_000 }), /SHIFT_ALREADY_OPEN/);

    // Hold, recall, discard cart
    const held = await engine.holdCart({
      actorRole: 'cashier',
      label: 'Tamu VIP',
      selections: [{ itemId: 'coffee', qty: 2 }],
    });
    assert.equal(held.label, 'Tamu VIP');
    await assert.rejects(
      () => engine.closeShift({ actorRole: 'cashier', actualCash: 200_000, reason: 'Coba tutup saat draft ada' }),
      /HELD_CARTS_EXIST/,
    );
    const recalled = await engine.recallHeldCart({ actorRole: 'cashier', heldId: held.id });
    assert.equal(recalled.lines[0].qty, 2);

    // Order created; cannot close shift while unpaid
    const order = await engine.createOrder({
      actorRole: 'cashier',
      source: 'CASHIER',
      selections: [{ itemId: 'satay', qty: 1 }],
    });
    await assert.rejects(
      () => engine.closeShift({ actorRole: 'cashier', actualCash: 200_000, reason: 'Coba tutup saat tagihan ada' }),
      /OPEN_ORDERS_EXIST/,
    );

    // Customer & waiter cannot pay order; cashier cannot complete kitchen ticket
    await assert.rejects(() => engine.payOrder({ actorRole: 'customer', orderId: order.id, cashReceived: 100_000 }), /FORBIDDEN_ROLE/);
    await assert.rejects(() => engine.payOrder({ actorRole: 'waiter', orderId: order.id, cashReceived: 100_000 }), /FORBIDDEN_ROLE/);
    const snap = await engine.snapshot();
    await assert.rejects(
      () => engine.completeKitchenTicket({ actorRole: 'cashier', ticketId: snap.tickets[0].id }),
      /FORBIDDEN_ROLE/,
    );

    // Manager approval for discount recalculates totals cleanly
    const approval = await engine.requestApproval({
      actorRole: 'cashier',
      orderId: order.id,
      kind: 'DISCOUNT',
      amount: 5_000,
      reason: 'Promo member',
    });
    await assert.rejects(
      () => engine.decideApproval({ actorRole: 'cashier', approvalId: approval.id, approve: true }),
      /FORBIDDEN_ROLE/,
    );
    const approved = await engine.decideApproval({ actorRole: 'manager', approvalId: approval.id, approve: true });
    assert.equal(approved.status, 'APPROVED');

    const afterDisc = (await engine.snapshot()).orders.find(o => o.id === order.id);
    assert.equal(afterDisc?.totals.discount, 5_000);
    assert.equal(afterDisc?.totals.net, 37_000);

    // Cancel unpaid order works, then paying cancelled order fails
    await engine.cancelOrder({ actorRole: 'manager', orderId: order.id, reason: 'Tamu batal' });
    await assert.rejects(
      () => engine.payOrder({ actorRole: 'cashier', orderId: order.id, cashReceived: 100_000 }),
      /ORDER_CANCELLED/,
    );

    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CP15: QA role selector and standalone simulation are strictly excluded from production bundles', () => {
  const qaSource = readFileSync(new URL('../rc114/app/apps/mobile/app/qa.tsx', import.meta.url), 'utf8');
  assert.match(qaSource, /process\.env\.EXPO_PUBLIC_STANDALONE_QA\s*===\s*'1'/);
  assert.match(qaSource, /standaloneProfile\(\)/);

  const config = createRequire(import.meta.url)('../rc114/app/apps/mobile/app.config.js');
  const run = env => {
    const old = { ...process.env };
    for (const k of Object.keys(process.env)) if (/^(EXPO_|TAVORA_|APP_ENV|EAS_)/.test(k)) delete process.env[k];
    Object.assign(process.env, env);
    try {
      return config({ config: {} });
    } finally {
      process.env = old;
    }
  };
  assert.throws(
    () => run({ TAVORA_ACCEPTANCE_BUILD: 'standalone', EXPO_PUBLIC_STANDALONE_QA: '1', APP_ENV: 'production' }),
    /FORBIDDEN/,
  );
  const prod = run({ APP_ENV: 'production', EXPO_PUBLIC_AUTH_API_URL: 'https://api.tavora.id' });
  assert.equal(prod.extra?.tavoraStandaloneQA, undefined);
});

test('CP16-CP20: all 10 menu items bundle local offline images, zero remote URLs, and preserve TAVORA web visual tokens', () => {
  const assetsDir = new URL('../rc114/app/apps/mobile/assets/menu/', import.meta.url);
  const expectedFiles = [
    'rice.webp', 'tea.webp', 'noodles.webp', 'orange.webp', 'omelette.png',
    'mineral.png', 'satay.webp', 'geprek.webp', 'coffee.webp', 'banana.webp',
  ];
  for (const fname of expectedFiles) {
    const buf = readFileSync(new URL(fname, assetsDir));
    assert.ok(buf.length > 1000, `Asset ${fname} should be a real bundled image`);
  }

  const dsSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/design-system.tsx', import.meta.url), 'utf8');
  const custSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/sim-customer.tsx', import.meta.url), 'utf8');
  const kitSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/sim-kitchen.tsx', import.meta.url), 'utf8');
  const ownerSrc = readFileSync(new URL('../rc114/app/apps/mobile/src/sim-owner.tsx', import.meta.url), 'utf8');

  // Authentic TAVORA web tokens present
  assert.match(dsSrc, /#F8F7F3/); // Dapur alabaster canvas
  assert.match(dsSrc, /#233D32/); // Dapur deep forest hero
  assert.match(dsSrc, /#182325/); // Kitchen dark slate KDS
  assert.match(dsSrc, /#203D35/); // Owner executive hero
  assert.match(dsSrc, /KeyboardAvoidingView/);
  assert.match(dsSrc, /useSafeAreaInsets/);

  // No initial-based DishThumb placeholders or remote HTTP image URLs in standalone UI
  for (const src of [dsSrc, custSrc, kitSrc, ownerSrc]) {
    assert.doesNotMatch(src, /DishThumb/);
    assert.doesNotMatch(src, /https?:\/\/[^\s'"]+\.(webp|png|jpg|jpeg)/i);
  }
});
