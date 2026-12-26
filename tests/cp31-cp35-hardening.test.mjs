// CP31-CP33 negative regressions: stale sessions, replayed commands, approval integrity, QA financial config.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { RestaurantSimEngine } from '../rc114/app/apps/mobile/src/sim-engine.ts';
import { SIM_RESTAURANT } from '../rc114/app/apps/mobile/src/sim-catalog.ts';

async function setup() {
  const raw = new DatabaseSync(':memory:');
  const engine = new RestaurantSimEngine({
    db: {
      execAsync: async sql => raw.exec(sql),
      runAsync: async (sql, ...p) => raw.prepare(sql).run(...p),
      getFirstAsync: async (sql, ...p) => raw.prepare(sql).get(...p) ?? null,
      getAllAsync: async (sql, ...p) => raw.prepare(sql).all(...p),
      closeAsync: async () => raw.close(),
    },
    id: () => crypto.randomUUID(),
  });
  await engine.init();
  await engine.openShift({ actorRole: 'cashier', openingCash: 100000 });
  return { raw, engine };
}

const rice = [{ itemId: 'rice', qty: 1, variantId: null, optionIds: [] }];
const guestOrder = (engine, session, commandId) =>
  engine.createOrder({
    actorRole: 'customer',
    source: 'CUSTOMER',
    tableId: session.tableId,
    customerSessionId: session.sessionId,
    selections: rice,
    commandId,
  });

test('CP31: retired sessions cannot order, bill, call staff or replay after table switch / new guest', async () => {
  const { engine } = await setup();
  const first = await engine.getCustomerSession();
  const order = await guestOrder(engine, first, 'c31-a');
  await engine.confirmOrder({ actorRole: 'waiter', orderId: order.id });
  assert.equal((await guestOrder(engine, first, 'c31-a')).id, order.id);

  for (const rotate of [{ startNewSession: true }, { tableId: 't2' }]) {
    const stale = await engine.getCustomerSession();
    await engine.updateCustomerSession(rotate);
    await assert.rejects(() => guestOrder(engine, stale, `stale-${stale.sessionId}`), /CUSTOMER_SESSION_STALE/);
    await assert.rejects(
      () => engine.requestAssistance({ actorRole: 'customer', tableId: stale.tableId, customerSessionId: stale.sessionId }),
      /CUSTOMER_SESSION_STALE/,
    );
  }
  await assert.rejects(() => guestOrder(engine, first, 'c31-a'), /CUSTOMER_SESSION_STALE/);
  await assert.rejects(
    () => engine.requestBill({ actorRole: 'customer', orderId: order.id, customerSessionId: first.sessionId }),
    /CUSTOMER_SESSION_STALE/,
  );

  // Another guest replaying a command id never receives the earlier guest's order.
  const current = await engine.getCustomerSession();
  await assert.rejects(() => guestOrder(engine, current, 'c31-a'), /IDEMPOTENCY_PAYLOAD_MISMATCH/);
});

test('CP31: replayed money commands with a different payload are rejected; duplicate assistance collapses', async () => {
  const { engine } = await setup();
  const session = await engine.getCustomerSession();
  const a = await guestOrder(engine, session, 'a');
  const b = await guestOrder(engine, session, 'b');
  await engine.confirmOrder({ actorRole: 'waiter', orderId: a.id });

  const call = () =>
    engine.requestAssistance({ actorRole: 'customer', tableId: session.tableId, orderId: a.id, customerSessionId: session.sessionId });
  assert.equal((await call()).id, (await call()).id);

  const pay = (orderId, cashReceived) => engine.payOrder({ actorRole: 'cashier', orderId, cashReceived, commandId: 'pay' });
  await pay(a.id, 100000);
  await assert.rejects(() => pay(b.id, 100000), /IDEMPOTENCY_PAYLOAD_MISMATCH/);
  await assert.rejects(() => pay(a.id, 90000), /IDEMPOTENCY_PAYLOAD_MISMATCH/);

  const cancel = orderId => engine.cancelOrder({ actorRole: 'cashier', orderId, reason: 'batal', commandId: 'cancel' });
  await cancel(b.id);
  await assert.rejects(() => cancel(a.id), /IDEMPOTENCY_PAYLOAD_MISMATCH/);

  const close = actualCash => engine.closeShift({ actorRole: 'cashier', actualCash, reason: 'tutup shift', commandId: 'close' });
  await close(100000);
  await assert.rejects(() => close(1), /IDEMPOTENCY_PAYLOAD_MISMATCH/);
});

test('CP32: no duplicate/unauthorized approvals; rejection changes no money; audit identifies the request', async () => {
  const { raw, engine } = await setup();
  const order = await engine.createOrder({ actorRole: 'waiter', source: 'WAITER', tableId: 't3', selections: rice });
  const ask = (kind, amount) =>
    engine.requestApproval({ actorRole: 'cashier', orderId: order.id, kind, amount, reason: 'alasan uji' });

  await assert.rejects(() => ask('DISCOUNT', 0), /INVALID_APPROVAL_AMOUNT/);
  const req = await ask('DISCOUNT', 1000);
  await assert.rejects(() => ask('DISCOUNT', 2000), /APPROVAL_ALREADY_PENDING/);
  for (const actorRole of ['cashier', 'waiter', 'kitchen', 'customer']) {
    await assert.rejects(() => engine.decideApproval({ actorRole, approvalId: req.id, approve: true }), /FORBIDDEN_ROLE/);
  }

  const money = () => JSON.stringify(raw.prepare('SELECT status, discount, net, service, tax, total FROM sim_orders').all());
  const before = money();
  await engine.decideApproval({ actorRole: 'manager', approvalId: req.id, approve: false });
  assert.equal(money(), before);
  await assert.rejects(
    () => engine.decideApproval({ actorRole: 'manager', approvalId: req.id, approve: true }),
    /APPROVAL_ALREADY_DECIDED/,
  );

  const audit = raw.prepare("SELECT metadata_json FROM sim_audit_events WHERE action = 'APPROVAL_REJECTED'").get();
  const meta = JSON.parse(audit.metadata_json);
  assert.equal(meta.approvalId, req.id);
  assert.equal(meta.requestedBy, 'cashier');
  assert.equal(meta.totalBefore, meta.totalAfter);

  // A decided request does not block a new one.
  await ask('DISCOUNT', 2000);
});

test('CP33: QA financial rates are integer basis points and are snapshotted per order', async () => {
  for (const bps of [SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps]) {
    assert.ok(Number.isInteger(bps) && bps >= 0 && bps <= 10000);
  }
  const { engine } = await setup();
  const order = await engine.createOrder({ actorRole: 'waiter', source: 'WAITER', tableId: 't3', selections: rice });
  assert.equal(order.totals.serviceBps, SIM_RESTAURANT.serviceBps);
  assert.equal(order.totals.taxBps, SIM_RESTAURANT.taxBps);
});

test('CP35.1: missing, fabricated and wrong-table customer sessions fail closed', async () => {
  const { engine, raw } = await setup();
  const session = await engine.getCustomerSession();
  for (const [customerSessionId, tableId] of [[undefined, session.tableId], ['fabricated', session.tableId], [session.sessionId, 't2']]) {
    await assert.rejects(() => engine.createOrder({ actorRole: 'customer', source: 'CUSTOMER', tableId, customerSessionId, selections: rice }), /CUSTOMER_SESSION_MISMATCH/);
    await assert.rejects(() => engine.requestAssistance({ actorRole: 'customer', tableId, customerSessionId }), /CUSTOMER_SESSION_MISMATCH/);
  }
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM sim_orders').get().n, 0);
});

test('CP35.1: assistance retries are isolated across guest rotation', async () => {
  const { engine } = await setup();
  const first = await engine.getCustomerSession();
  const call = session => engine.requestAssistance({ actorRole: 'customer', tableId: session.tableId, customerSessionId: session.sessionId });
  const a = await call(first);
  assert.equal((await call(first)).id, a.id);
  const second = await engine.updateCustomerSession({ startNewSession: true });
  const b = await call(second);
  assert.notEqual(a.id, b.id);
  assert.equal((await call(second)).id, b.id);
});

test('CP35.1: changed order payload cannot replay a command', async () => {
  const { engine } = await setup();
  const session = await engine.getCustomerSession();
  const a = await guestOrder(engine, session, 'payload');
  assert.equal((await guestOrder(engine, session, 'payload')).id, a.id);
  await assert.rejects(() => engine.createOrder({ actorRole: 'customer', source: 'CUSTOMER', tableId: session.tableId, customerSessionId: session.sessionId, selections: [{ ...rice[0], qty: 2 }], commandId: 'payload' }), /IDEMPOTENCY_PAYLOAD_MISMATCH/);
});

test('CP35.1: legacy approval without snapshot cannot mutate money', async () => {
  const { engine, raw } = await setup();
  const order = await engine.createOrder({ actorRole: 'waiter', source: 'WAITER', tableId: 't3', selections: rice });
  const req = await engine.requestApproval({ actorRole: 'cashier', orderId: order.id, kind: 'DISCOUNT', amount: 1000, reason: 'alasan uji' });
  raw.prepare('UPDATE sim_approvals SET order_snapshot = NULL WHERE id = ?').run(req.id);
  const before = raw.prepare('SELECT * FROM sim_orders WHERE id = ?').get(order.id);
  await assert.rejects(() => engine.decideApproval({ actorRole: 'manager', approvalId: req.id, approve: true }), /APPROVAL_STALE/);
  assert.deepEqual(raw.prepare('SELECT * FROM sim_orders WHERE id = ?').get(order.id), before);
  assert.equal(raw.prepare('SELECT status FROM sim_approvals WHERE id = ?').get(req.id).status, 'PENDING');
  await engine.decideApproval({ actorRole: 'manager', approvalId: req.id, approve: false });
});
