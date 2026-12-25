// CP8 targeted negative security, RBAC, isolation, cleartext, and financial integrity suite.
// Runs outside rc114/app/ so the frozen 2,840-file source tree and 122 RC96 suites stay intact.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID, createHash} from 'node:crypto';
import Module, {createRequire} from 'node:module';
import {prepareUnified, createUnifiedServer} from '../rc114/app/apps/unified-lab/server.mjs';
import {fixture} from '../rc114/app/apps/integration-lab/server.mjs';
import {snapshot, restore} from '../rc114/app/apps/unified-lab/backup.mjs';
import {allocateSplit} from '../rc114/app/apps/integration-lab/split-bill.mjs';
import {calculate} from '../rc114/app/packages/poc-core/core.js';
import {keyPair, signEvent, streamFor, hash} from '../rc114/app/packages/sync-core/index.js';
import {createOfflineAccess} from '../rc114/app/apps/mobile/src/offline-access-core.ts';

const require = createRequire(import.meta.url);
const appConfig = require('../rc114/app/apps/mobile/app.config.js');
const baseExpo = require('../rc114/app/apps/mobile/app.json').expo;

const PASS = 'Synthetic-CP8!2026';
const uid = () => randomUUID();
const selRice = {itemId: 'rice', variantId: null, optionIds: []};

let dir, lab, server, base, operator, clock = Date.UTC(2026, 11, 20, 5, 0, 0);
let a, b, outlet2, actorsA = {}, actorsB = {}, devsA = {};

async function startServer() {
  lab = prepareUnified(dir, {now: () => clock});
  operator = lab.operatorToken;
  server = createUnifiedServer(lab, {workspace: true, beta: true});
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
}

async function stopServer() {
  if (server) {
    await new Promise(r => server.close(r));
    server = null;
  }
  if (lab) {
    lab.db.close();
    lab = null;
  }
}

async function req(path, method = 'GET', token = null, body = undefined, extraHeaders = {}) {
  const headers = {
    ...(token ? {Authorization: `Bearer ${token}`} : {}),
    ...(body !== undefined ? {'Content-Type': 'application/json'} : {}),
    ...extraHeaders,
  };
  const r = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const text = await r.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = {raw: text};
  }
  return {status: r.status, data};
}

const ok = async p => {
  const r = await p;
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
};
const bad = async (p, status, code = null) => {
  const r = await p;
  assert.equal(r.status, status, `Expected ${status}/${code ?? '*'}, got ${r.status} ${JSON.stringify(r.data)}`);
  if (code) assert.equal(r.data.code, code, `Expected code ${code}, got ${JSON.stringify(r.data)}`);
  return r.data;
};

const op = (action, body, extraHeaders = {}) => req('/operator/' + action, body ? 'POST' : 'GET', operator, body, extraHeaders);
const mer = (t, action, token, body) => req(`/merchant/${t.tenantId}/${action}`, body ? 'POST' : 'GET', token, body);
const call = (t, mod, action, token, body, method = body ? 'POST' : 'GET') => req(`/${mod}/${t.tenantId}/${action}`, method, token, body);
const cmd = (t, mod, action, token, body, commandId = uid()) => call(t, mod, action, token, {commandId, ...body});
const login = async (t, username = 'owner', device = {}, outlet = t.outletId) =>
  (await ok(req(`/identity/${t.tenantId}/login`, 'POST', null, {outletId: outlet, username, password: PASS, ...device}))).token;

async function makeStaff(t, ownerToken, username, role, kind = null, outlet = t.outletId) {
  await ok(mer(t, `users/${outlet}`, ownerToken, {name: username, username, password: PASS, role}));
  let device = {};
  if (kind) {
    const enrolled = await ok(mer(t, `devices/${outlet}`, ownerToken, {name: `${username}-${kind}`, kind}));
    device = {deviceId: enrolled.id, deviceSecret: enrolled.secret};
  }
  const token = await login(t, username, device, outlet);
  return {token, device, userId: (await ok(req(`/identity/${t.tenantId}/me`, 'GET', token))).userId};
}

async function createAndServeOrder(t, waiterToken, cashierToken, chefToken, tableId, qty = 1, epoch = 1) {
  const reqId = `cp8-req-${uid().slice(0, 8)}`;
  await ok(call(t, 'waiter', 'requests', waiterToken, {
    id: reqId, tableId, guests: 2, catalogVersion: 1, lines: [{...selRice, qty}],
  }));
  const order = await ok(cmd(t, 'shared', 'accept', cashierToken, {requestId: reqId, epoch}));
  const tickets = (await ok(call(t, 'kitchen', 'tickets', chefToken))).tickets.filter(x => x.orderId === order.id);
  assert.ok(tickets.length >= 1);
  for (const tk of tickets) {
    let v = tk.version;
    for (const status of ['PREPARING', 'READY', 'SERVED']) {
      await ok(cmd(t, 'kitchen', 'transition', status === 'SERVED' ? waiterToken : chefToken, {
        ticketId: tk.id, version: v++, epoch, status,
      }));
    }
  }
  return order;
}

function makeSignedSaleEvent({stream, key, seq, orderId, paymentId, catalogVersion, qty = 1}) {
  const lines = [{...selRice, name: 'Nasi Goreng', price: 35000, modifier: 0, qty, catalogVersion}];
  const totals = calculate(lines, 0, 500, 1000);
  const eventId = `evt-${uid().slice(0, 12)}`;
  const body = JSON.stringify({
    version: 2,
    kind: 'LOCAL',
    stream,
    owner: stream,
    eventId,
    seq,
    orderId,
    paymentId,
    total: totals.total,
    received: totals.total,
    change: 0,
    snapshot: {lines, discount: 0, serviceBps: 500, taxBps: 1000, totals},
  });
  return signEvent({id: eventId, seq, hash: hash(body), body}, key.privateKey);
}

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tavora-cp8-sec-'));
  await startServer();

  a = await ok(op('provision', {
    commandId: uid(), plan: 'RESTAURANT', name: 'Tenant Alpha', outletName: 'Alpha Main',
    username: 'owner', displayName: 'Owner Alpha', password: PASS,
  }));
  b = await ok(op('provision', {
    commandId: uid(), plan: 'RESTAURANT', name: 'Tenant Beta', outletName: 'Beta Main',
    username: 'owner', displayName: 'Owner Beta', password: PASS,
  }));

  actorsA.owner = await login(a);
  actorsB.owner = await login(b);
  outlet2 = await ok(mer(a, 'outlets', actorsA.owner, {name: 'Alpha Branch', code: 'BR2', mode: 'FULL'}));

  const cat = {...fixture(), suppliers: [{id: 'sup-1', name: 'Synthetic Supplier', active: true}]};
  await ok(req(`/catalog/${a.tenantId}/outlets/${a.outletId}`, 'PUT', actorsA.owner, {expectedVersion: 0, catalog: cat}));
  await ok(req(`/catalog/${b.tenantId}/outlets/${b.outletId}`, 'PUT', actorsB.owner, {expectedVersion: 0, catalog: cat}));

  actorsA.mgr = await makeStaff(a, actorsA.owner, 'mgr1', 'MGR');
  actorsA.fin = await makeStaff(a, actorsA.owner, 'fin1', 'FIN');
  actorsA.buy = await makeStaff(a, actorsA.owner, 'buy1', 'BUY');
  actorsA.inv = await makeStaff(a, actorsA.owner, 'inv1', 'INV');
  actorsA.sup = await makeStaff(a, actorsA.owner, 'sup1', 'SUP', 'TERMINAL');
  actorsA.cash = await makeStaff(a, actorsA.owner, 'cash1', 'CASH', 'TERMINAL');
  actorsA.wait = await makeStaff(a, actorsA.owner, 'wait1', 'WAIT', 'WAITER');
  actorsA.kit = await makeStaff(a, actorsA.owner, 'kit1', 'KIT', 'KDS');
  actorsA.mgr2 = await makeStaff(a, actorsA.owner, 'mgr2', 'MGR', null, outlet2.id);
  actorsA.cashOff = await makeStaff(a, actorsA.owner, 'cashoff', 'CASH', 'TERMINAL');
  devsA.cash = actorsA.cash.device;
  devsA.wait = actorsA.wait.device;
  devsA.kit = actorsA.kit.device;

  // Enable inventory strictly, stock rice at 2000g (2kg * 20000 = 40000 IDR).
  await ok(cmd(a, 'inventory', 'ingredient', actorsA.owner, {id: 'rice', name: 'Rice', base: 'g', minimum: 0}));
  const po = await ok(cmd(a, 'inventory', 'purchase', actorsA.buy.token, {
    supplierId: 'sup-1', lines: [{ingredientId: 'rice', unit: 'kg', qty: 2, unitCost: 20000}],
  }));
  await ok(cmd(a, 'inventory', 'approve', actorsA.owner, {orderId: po.id, version: 1, reason: 'Initial synthetic PO'}));
  await ok(cmd(a, 'inventory', 'receive', actorsA.inv.token, {orderId: po.id, version: 2, lines: [{ingredientId: 'rice', qty: 2}]}));
  await ok(cmd(a, 'inventory', 'recipe', actorsA.owner, {selection: selRice, expectedVersion: 0, components: [{ingredientId: 'rice', qty: 100}]}));
  await ok(call(a, 'shared', 'authority', actorsA.owner, {expectedEpoch: 0, state: 'ACTIVE'}, 'PUT'));
});

after(async () => {
  await stopServer();
  rmSync(dir, {recursive: true, force: true});
});

test('1. tenant isolation and intra-tenant outlet isolation deny cross-scope access', async () => {
  const crossEndpoints = [
    ['identity', 'me'],
    ['merchant', 'outlets'],
    ['admin', 'users'],
    ['admin', 'devices'],
    ['admin', 'audit'],
    ['finance', 'report'],
    ['finance', 'journal'],
    ['inventory', 'stock'],
    ['shared', 'orders'],
    ['offline', 'sales'],
  ];
  for (const [mod, action] of crossEndpoints) {
    await bad(call(b, mod, action, actorsA.owner), 401, 'UNAUTHENTICATED');
    await bad(call(a, mod, action, actorsB.owner), 401, 'UNAUTHENTICATED');
  }
  await bad(req(`/catalog/${a.tenantId}/outlets/${b.outletId}`, 'GET', actorsA.owner), 404, 'NOT_FOUND');
  await bad(req(`/reservations/${b.tenantId}/list?from=${clock}&to=${clock + 3600_000}`, 'GET', actorsA.owner), 401, 'UNAUTHENTICATED');

  // Intra-tenant Outlet 2 manager cannot access Outlet 1 resources via AuthService or catalog API
  await bad(req(`/catalog/${a.tenantId}/outlets/${a.outletId}`, 'GET', actorsA.mgr2.token), 403, 'FORBIDDEN');
  await assert.rejects(() => lab.auth.users(a.tenantId, actorsA.mgr2.token, a.outletId), err => err.status === 403 && err.code === 'FORBIDDEN');
  await assert.rejects(() => lab.auth.devices(a.tenantId, actorsA.mgr2.token, a.outletId), err => err.status === 403 && err.code === 'FORBIDDEN');
  await assert.rejects(() => lab.auth.auditList(a.tenantId, actorsA.mgr2.token, a.outletId), err => err.status === 403 && err.code === 'FORBIDDEN');
  await assert.rejects(() => lab.auth.users(a.tenantId, actorsA.mgr.token, outlet2.id), err => err.status === 403 && err.code === 'FORBIDDEN');
});

test('2. RBAC privilege escalation, self-approval, and operator CLI-only guards fail closed', async () => {
  // Lower roles blocked from privileged endpoints
  await bad(call(a, 'finance', 'report', actorsA.cash.token), 403, 'FORBIDDEN');
  await bad(call(a, 'finance', 'report', actorsA.wait.token), 403, 'FORBIDDEN');
  await bad(call(a, 'finance', 'report', actorsA.kit.token), 403, 'FORBIDDEN');
  await bad(call(a, 'finance', 'report', actorsA.inv.token), 403, 'FORBIDDEN');
  await bad(call(a, 'finance', 'report', actorsA.buy.token), 403, 'FORBIDDEN');
  await bad(call(a, 'finance', 'report', actorsA.sup.token), 403, 'FORBIDDEN');

  // MGR blocked from OWN-only mutations
  await bad(mer(a, 'outlets', actorsA.mgr.token, {name: 'Rogue', code: 'ROG', mode: 'FULL'}), 403, 'FORBIDDEN');
  await assert.rejects(() => lab.auth.updateCompany(a.tenantId, actorsA.mgr.token, {name: 'Hijack'}), err => err.status === 403 && err.code === 'FORBIDDEN');
  await bad(cmd(a, 'finance', 'fund', actorsA.mgr.token, {amount: 100000, reason: 'Unauthorized funding'}), 403, 'FORBIDDEN');
  await bad(cmd(a, 'finance', 'close', actorsA.mgr.token, {period: '2026-11', reason: 'Unauthorized close'}), 403, 'FORBIDDEN');
  await bad(cmd(a, 'admin', 'role', actorsA.mgr.token, {userId: actorsA.mgr.userId, expectedRole: 'MGR', role: 'FIN', reason: 'Self role edit'}), 403, 'SELF_CHANGE');

  // Maker-checker self-approval rejected on treasury expense
  await ok(cmd(a, 'finance', 'fund', actorsA.owner, {amount: 500000, reason: 'Synthetic treasury fund'}));
  const exp = await ok(cmd(a, 'finance', 'expense', actorsA.mgr.token, {amount: 50000, category: 'SUPPLIES', reason: 'Cleaning supplies'}));
  await bad(cmd(a, 'finance', 'approve-expense', actorsA.mgr.token, {expenseId: exp.id, reason: 'Self approving'}), 403, 'SELF_APPROVAL');
  await bad(cmd(a, 'finance', 'reject-expense', actorsA.mgr.token, {expenseId: exp.id, reason: 'Self rejecting'}), 403, 'SELF_APPROVAL');

  // Operator endpoints reject browser Origin and Sec-Fetch-Site
  await bad(op('merchants', undefined, {Origin: 'http://evil.example'}), 403, 'UNIFIED_LOCAL_ONLY');
  await bad(op('merchants', undefined, {'Sec-Fetch-Site': 'cross-site'}), 403, 'OPERATOR_CLI_ONLY');
  await bad(op('merchants', undefined, {'Sec-Fetch-Site': 'same-origin'}), 403, 'OPERATOR_CLI_ONLY');
});

test('3. authentication lockout, revocation, capability scoping, and backup-restore session invalidation', async () => {
  // Capability scoping by device kind
  const ownerMe = await ok(req(`/identity/${a.tenantId}/me`, 'GET', actorsA.owner));
  assert.ok(!ownerMe.capabilities.includes('pos'));
  assert.ok(!ownerMe.capabilities.includes('waiter'));
  assert.ok(!ownerMe.capabilities.includes('kitchen'));
  const waiterMe = await ok(req(`/identity/${a.tenantId}/me`, 'GET', actorsA.wait.token));
  assert.deepEqual(waiterMe.capabilities, ['waiter']);
  const kitMe = await ok(req(`/identity/${a.tenantId}/me`, 'GET', actorsA.kit.token));
  assert.deepEqual(kitMe.capabilities, ['kitchen']);

  // 5 consecutive failed logins trigger 15-minute lockout
  await ok(mer(a, `users/${a.outletId}`, actorsA.owner, {name: 'Lock Target', username: 'lockme', password: PASS, role: 'FIN'}));
  for (let i = 0; i < 5; i++) {
    await bad(req(`/identity/${a.tenantId}/login`, 'POST', null, {outletId: a.outletId, username: 'lockme', password: 'WrongPassword!1'}), 401, 'INVALID_CREDENTIALS');
  }
  await bad(req(`/identity/${a.tenantId}/login`, 'POST', null, {outletId: a.outletId, username: 'lockme', password: PASS}), 401, 'INVALID_CREDENTIALS');

  // Logout, role change, device revoke immediately invalidate active sessions
  const tempUser = await makeStaff(a, actorsA.owner, 'revokeu', 'CASH', 'TERMINAL');
  await ok(req(`/identity/${a.tenantId}/logout`, 'POST', tempUser.token));
  await bad(req(`/identity/${a.tenantId}/me`, 'GET', tempUser.token), 401, 'UNAUTHENTICATED');

  const tempLogin2 = await login(a, 'revokeu', tempUser.device);
  await ok(cmd(a, 'admin', 'role', actorsA.owner, {userId: tempUser.userId, expectedRole: 'CASH', role: 'WAIT', reason: 'Revoke test role change'}));
  await bad(req(`/identity/${a.tenantId}/me`, 'GET', tempLogin2), 401, 'UNAUTHENTICATED');

  const tempLogin3 = await login(a, 'revokeu', tempUser.device);
  await ok(cmd(a, 'admin', 'revoke', actorsA.owner, {deviceId: tempUser.device.deviceId, expectedVersion: 1, reason: 'Revoke test device'}));
  await bad(req(`/identity/${a.tenantId}/me`, 'GET', tempLogin3), 401, 'UNAUTHENTICATED');

  // Backup restore invalidates all previously active sessions
  const backupParent = mkdtempSync(join(tmpdir(), 'tavora-cp8-bk-'));
  const snapDir = join(backupParent, 'snap-cp8');
  const restoreDir = join(backupParent, 'restore-cp8');
  try {
    await snapshot(dir, snapDir);
    const res = restore(snapDir, restoreDir);
    assert.equal(res.restored, true);
    assert.equal(res.sessionsRevoked, true);
    const restoredLab = prepareUnified(restoreDir, {now: () => clock});
    try {
      const activeCount = restoredLab.db.raw.prepare('SELECT count(*) AS n FROM auth_sessions WHERE revoked=0').get().n;
      assert.equal(activeCount, 0);
    } finally {
      restoredLab.db.close();
    }
  } finally {
    rmSync(backupParent, {recursive: true, force: true});
  }
});

test('4, 5, 6 & 8. duplicate payments, atomicity, idempotency, and concurrent checkout', async () => {
  const order = await createAndServeOrder(a, actorsA.wait.token, actorsA.cash.token, actorsA.kit.token, 't1', 1);
  const settlePayload = {orderId: order.id, version: order.version, epoch: 1, received: 50000};
  const cmdId = uid();

  // Concurrent checkout race with distinct command IDs: exactly 1 succeeds, 1 gets 409 ORDER_CONFLICT
  const race = await Promise.all([
    cmd(a, 'shared', 'settle', actorsA.cash.token, settlePayload, cmdId),
    cmd(a, 'shared', 'settle', actorsA.cash.token, settlePayload, uid()),
  ]);
  const wins = race.filter(r => r.status === 200);
  const losses = race.filter(r => r.status === 409);
  assert.equal(wins.length, 1, JSON.stringify(race));
  assert.equal(losses.length, 1, JSON.stringify(race));
  assert.equal(losses[0].data.code, 'ORDER_CONFLICT');
  const winnerCmdId = race[0].status === 200 ? cmdId : null;

  // Duplicate payment attempt with fresh commandId fails cleanly
  await bad(cmd(a, 'shared', 'settle', actorsA.cash.token, settlePayload, uid()), 409, 'ORDER_CONFLICT');
  const settlementCount = lab.db.raw.prepare('SELECT count(*) AS n FROM lab_shared_settlements WHERE tenant_id=? AND order_id=?').get(a.tenantId, order.id).n;
  assert.equal(settlementCount, 1);

  // Idempotency: exact replay returns identical result; mutated payload rejects 409; different actor rejects 403
  const replayKey = uid();
  const exp1 = await ok(cmd(a, 'finance', 'expense', actorsA.fin.token, {amount: 10000, category: 'OTHER', reason: 'Idempotent check'}, replayKey));
  assert.deepEqual(await ok(cmd(a, 'finance', 'expense', actorsA.fin.token, {amount: 10000, category: 'OTHER', reason: 'Idempotent check'}, replayKey)), exp1);
  await bad(cmd(a, 'finance', 'expense', actorsA.fin.token, {amount: 20000, category: 'OTHER', reason: 'Idempotent check'}, replayKey), 409, 'KEY_HASH_MISMATCH');
  await bad(cmd(a, 'finance', 'expense', actorsA.mgr.token, {amount: 10000, category: 'OTHER', reason: 'Idempotent check'}, replayKey), 403, 'FORBIDDEN');

  // Atomicity: insufficient treasury cash rolls back expense status and journal
  const beforeJ = lab.db.raw.prepare('SELECT count(*) AS n FROM lab_finance_journal WHERE tenant_id=?').get(a.tenantId).n;
  const bigExp = await ok(cmd(a, 'finance', 'expense', actorsA.fin.token, {amount: 99900000, category: 'RENT', reason: 'Exceeds treasury'}));
  await bad(cmd(a, 'finance', 'approve-expense', actorsA.owner, {expenseId: bigExp.id, reason: 'Try overpay'}), 409, 'INSUFFICIENT_TREASURY_CASH');
  const bigExpRow = lab.db.raw.prepare('SELECT status FROM lab_finance_expenses WHERE tenant_id=? AND id=?').get(a.tenantId, bigExp.id);
  assert.equal(bigExpRow.status, 'PENDING');
  assert.equal(lab.db.raw.prepare('SELECT count(*) AS n FROM lab_finance_journal WHERE tenant_id=?').get(a.tenantId).n, beforeJ);

  // Atomicity: posting into closed period rejects and rolls back command
  await ok(cmd(a, 'finance', 'close', actorsA.owner, {period: '2026-11', reason: 'Close prior month'}));
  const savedClock = clock;
  clock = Date.UTC(2026, 10, 15, 5, 0, 0);
  const closedCmd = uid();
  try {
    await bad(cmd(a, 'finance', 'fund', actorsA.owner, {amount: 1000, reason: 'Backdated fund'}, closedCmd), 409, 'PERIOD_CLOSED');
    assert.equal(lab.db.raw.prepare('SELECT count(*) AS n FROM lab_finance_commands WHERE tenant_id=? AND id=?').get(a.tenantId, closedCmd).n, 0);
  } finally {
    clock = savedClock;
  }

  // Silence unused warning while proving winner deterministic check
  assert.ok(winnerCmdId === null || typeof winnerCmdId === 'string');
});

test('7. offline sync conflicts, grant limits, seal locks, unresolved evidence, and lease clock rollback', async () => {
  await ok(call(a, 'offline', 'grant', actorsA.owner, {
    deviceId: actorsA.cashOff.device.deviceId,
    userId: actorsA.cashOff.userId,
    catalogVersion: 1,
    maxSales: 1,
    maxAmount: 50000,
  }));
  const lane = await ok(call(a, 'offline', 'lane', actorsA.cashOff.token));
  const kp = keyPair();
  await ok(call(a, 'offline', 'register', actorsA.cashOff.token, {publicKey: kp.publicKey}));
  const stream = streamFor({tenantId: a.tenantId, outletId: a.outletId, userId: actorsA.cashOff.userId, deviceId: actorsA.cashOff.device.deviceId});
  assert.equal(stream, lane.streamId);

  const e1 = makeSignedSaleEvent({stream, key: kp, seq: 1, orderId: 'off-ord-1', paymentId: 'off-pay-1', catalogVersion: 1, qty: 1});
  // Tampered hash & signature rejected
  await bad(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [{...e1, hash: '0'.repeat(64)}]}), 400, 'HASH_MISMATCH');
  await bad(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [{...e1, signature: Buffer.alloc(64, 1).toString('base64')}]}), 403, 'INVALID_SIGNATURE');
  // Gap sequence rejected
  const e2Gap = makeSignedSaleEvent({stream, key: kp, seq: 2, orderId: 'off-ord-2', paymentId: 'off-pay-2', catalogVersion: 1, qty: 1});
  assert.equal((await ok(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [e2Gap]}))).results[0].status, 'GAP');

  // Valid sale 1 succeeds, duplicate orderId with new eventId rejected with SALE_CONFLICT
  assert.equal((await ok(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [e1]}))).results[0].status, 'ACKED');
  const dupSale = makeSignedSaleEvent({stream, key: kp, seq: 2, orderId: 'off-ord-1', paymentId: 'off-pay-dup', catalogVersion: 1, qty: 1});
  assert.equal((await ok(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [dupSale]}))).results[0].code, 'SALE_CONFLICT');

  // Max sales limit (1) exceeded -> 409 OFFLINE_GRANT_LIMIT
  const e2 = makeSignedSaleEvent({stream, key: kp, seq: 2, orderId: 'off-ord-3', paymentId: 'off-pay-3', catalogVersion: 1, qty: 1});
  await bad(call(a, 'offline', 'push', actorsA.cashOff.token, {events: [e2]}), 409, 'OFFLINE_GRANT_LIMIT');

  // Unresolved rejected-paid exception blocks sealing
  await ok(call(a, 'offline', 'exception', actorsA.cashOff.token, {event: e2, reason: 'Exceeded offline cap during outage'}));
  const {sealMessage, manifestDigest} = await import('../rc114/app/packages/sync-core/lane.js');
  const {sign} = await import('node:crypto');
  const manifest = {streamId: stream, lastSeq: 1, total: 40425, digest: manifestDigest([{seq: 1, id: e1.id, hash: e1.hash, total: 40425}])};
  const sealSig = sign(null, Buffer.from(sealMessage(manifest)), kp.privateKey).toString('base64');
  await bad(call(a, 'offline', 'seal', actorsA.cashOff.token, {...manifest, signature: sealSig}), 409, 'OFFLINE_UNRESOLVED_EVIDENCE');

  // Offline PIN lease core rejects expiry crossing and clock rollback
  let rawVault = null, nowMs = 1000, hook = () => {};
  const vault = {read: async () => rawVault, write: async s => {rawVault = s; hook(JSON.parse(s));}, clear: async () => {rawVault = null;}};
  const deps = {vault, derive: async () => 'b'.repeat(64), salt: async () => 'c'.repeat(64), id: uid, now: () => nowMs};
  const access = createOfflineAccess(deps);
  const scope = {tenantId: a.tenantId, outletId: a.outletId, userId: actorsA.cashOff.userId, deviceId: actorsA.cashOff.device.deviceId, role: 'CASH'};
  hook = () => {nowMs = 2000;};
  await assert.rejects(access.install(scope, stream, 2000, '48291763', async () => {}), /PERMIT_EXPIRED/);
  nowMs = 1999;
  await assert.rejects(createOfflineAccess(deps).unlock('48291763', async () => {}), /CLOCK_ROLLBACK/);
});

test('9. crash recovery fence blocks delayed execution and prevents self-approval', async () => {
  const fencedCmd = uid();
  await ok(call(a, 'recovery', 'request', actorsA.cash.token, {path: 'shared/accept', id: fencedCmd, reason: 'Timed out during local restart'}));
  await bad(call(a, 'recovery', 'approve', actorsA.cash.token, {path: 'shared/accept', id: fencedCmd, reason: 'Cashier self fence'}), 403, 'FORBIDDEN');
  await ok(call(a, 'recovery', 'approve', actorsA.owner, {path: 'shared/accept', id: fencedCmd, reason: 'Reviewed and fenced safely'}));
  await bad(cmd(a, 'shared', 'accept', actorsA.cash.token, {requestId: 'missing', epoch: 1}, fencedCmd), 409, 'COMMAND_FENCED');

  // Cannot fence an already committed command
  const existingCmd = lab.db.raw.prepare('SELECT id FROM lab_shared_commands WHERE tenant_id=? LIMIT 1').get(a.tenantId).id;
  const st = await ok(call(a, 'recovery', 'status', actorsA.cash.token, {path: 'shared/accept', id: existingCmd}));
  assert.equal(st.state, 'COMMITTED_REPLAY_REQUIRED');
  const reqCommitted = await ok(call(a, 'recovery', 'request', actorsA.cash.token, {path: 'shared/accept', id: existingCmd, reason: 'Attempt to request committed'}));
  assert.equal(reqCommitted.state, 'COMMITTED_REPLAY_REQUIRED');
  await bad(call(a, 'recovery', 'approve', actorsA.owner, {path: 'shared/accept', id: existingCmd, reason: 'Should fail no request'}), 404, 'NOT_FOUND');
});

test('10, 11 & 12. integer IDR rounding, inventory consistency, trigger immutability, and RC44 journal integrity', async () => {
  // Exact integer IDR conservation on prime price + odd bps + multi-way split
  const lines = [{price: 33333, modifier: 177, qty: 3}, {price: 19999, modifier: 0, qty: 2}];
  const totals = calculate(lines, 1000, 505, 1111);
  assert.ok(Number.isSafeInteger(totals.total));
  assert.equal(totals.net + totals.service + totals.tax, totals.total);
  assert.throws(() => calculate([{price: 100.5, modifier: 0, qty: 1}], 0, 500, 1000));
  assert.throws(() => calculate([{price: -500, modifier: 0, qty: 1}], 0, 500, 1000));

  const splitSnap = {lines, totals: calculate(lines, 0, 505, 1111)};
  const split = allocateSplit(splitSnap, [{quantities: [1, 1]}, {quantities: [1, 1]}, {quantities: [1, 0]}]);
  assert.equal(split.parts.reduce((s, p) => s + p.total, 0), splitSnap.totals.total);
  assert.ok(split.parts.every(p => Number.isSafeInteger(p.total)));

  // Strict inventory blocks under-stock cooking with zero partial deduction
  const orderTooBig = await createAndServeOrder(a, actorsA.wait.token, actorsA.cash.token, actorsA.kit.token, 't2', 1);
  assert.ok(orderTooBig.id);
  const stockBefore = (await ok(call(a, 'inventory', 'stock', actorsA.owner))).items.find(x => x.id === 'rice').qty;
  const bigReqId = `cp8-nostock-${uid().slice(0, 8)}`;
  await ok(call(a, 'waiter', 'requests', actorsA.wait.token, {
    id: bigReqId, tableId: 't3', guests: 2, catalogVersion: 1, lines: [{...selRice, qty: 50}],
  }));
  const bigOrder = await ok(cmd(a, 'shared', 'accept', actorsA.cash.token, {requestId: bigReqId, epoch: 1}));
  const bigTicket = (await ok(call(a, 'kitchen', 'tickets', actorsA.kit.token))).tickets.find(x => x.orderId === bigOrder.id);
  await bad(cmd(a, 'kitchen', 'transition', actorsA.kit.token, {ticketId: bigTicket.id, version: bigTicket.version, epoch: 1, status: 'PREPARING'}), 409, 'INSUFFICIENT_STOCK_OR_LIMIT');
  const stockAfter = (await ok(call(a, 'inventory', 'stock', actorsA.owner))).items.find(x => x.id === 'rice').qty;
  assert.equal(stockAfter, stockBefore);

  // Moving-average costing matches trial-balanced report
  const report = await ok(call(a, 'finance', 'report', actorsA.owner));
  assert.equal(report.trialBalanceDifference, 0);
  assert.equal(report.balanceSheet.difference, 0);

  // SQLite immutability triggers reject direct UPDATE / DELETE on authoritative tables
  const immutableTables = [
    'lab_finance_journal', 'lab_shared_settlements', 'lab_finance_commands',
    'lab_finance_closes', 'sync_sales', 'lab_offline_grants',
    'lab_offline_exceptions', 'lab_recovery_fences',
  ];
  for (const tbl of immutableTables) {
    assert.throws(() => lab.db.raw.exec(`UPDATE ${tbl} SET tenant_id='tampered'`), /IMMUTABLE_/);
    assert.throws(() => lab.db.raw.exec(`DELETE FROM ${tbl}`), /IMMUTABLE_/);
  }

  // RC44 read-time journal integrity rejects corrupted out-of-band entry with HTTP 409
  const corruptParent = mkdtempSync(join(tmpdir(), 'tavora-cp8-rc44-'));
  const corruptDir = join(corruptParent, 'corrupt-rc44');
  await snapshot(dir, corruptDir);
  const corruptLab = prepareUnified(corruptDir, {now: () => clock});
  const corruptServer = createUnifiedServer(corruptLab);
  await new Promise(r => corruptServer.listen(0, '127.0.0.1', r));
  try {
    corruptLab.db.raw.exec('DROP TRIGGER finance_journal_update');
    corruptLab.db.raw.prepare(`UPDATE lab_finance_journal SET lines='[{"account":"CASH","debit":100,"credit":0},{"account":"CAPITAL","debit":0,"credit":99}]' WHERE tenant_id=? AND kind='FUND'`).run(a.tenantId);
    const cBase = `http://127.0.0.1:${corruptServer.address().port}/api/v1`;
    const r = await fetch(`${cBase}/finance/${a.tenantId}/report`, {headers: {Authorization: `Bearer ${actorsA.owner}`}});
    assert.equal(r.status, 409);
    const body = await r.json();
    assert.equal(body.code, 'JOURNAL_ENTRY_UNBALANCED');
  } finally {
    await new Promise(r => corruptServer.close(r));
    corruptLab.db.close();
    rmSync(corruptParent, {recursive: true, force: true});
  }
});

test('13. cleartext traffic and QA acceptance configuration fail closed outside scoped QA loopback builds', async () => {
  const keys = ['TAVORA_ACCEPTANCE_BUILD', 'EXPO_PUBLIC_AUTH_API_URL', 'EXPO_PUBLIC_UNIFIED_LAB', 'EXPO_PUBLIC_OFFLINE_LAB', 'EXPO_PUBLIC_KITCHEN_LAB', 'APP_ENV', 'TAVORA_ENV', 'EAS_BUILD_PROFILE'];
  const withEnv = (env, fn) => {
    const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
    try {
      for (const k of keys) delete process.env[k];
      Object.assign(process.env, env);
      return fn();
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };

  // Normal build returns clean base config without QA plugin or cleartext settings
  withEnv({}, () => {
    const cfg = appConfig({config: baseExpo});
    assert.deepEqual(cfg, baseExpo);
    assert.equal(cfg.android.package, 'id.tavora.dev');
  });

  // Production targets block acceptance build, lab flags, and http:// API URLs
  for (const prodFlag of [{APP_ENV: 'production'}, {TAVORA_ENV: 'production'}, {EAS_BUILD_PROFILE: 'production'}]) {
    withEnv({...prodFlag, TAVORA_ACCEPTANCE_BUILD: '1', EXPO_PUBLIC_AUTH_API_URL: 'http://127.0.0.1:4310', EXPO_PUBLIC_UNIFIED_LAB: '1', EXPO_PUBLIC_OFFLINE_LAB: '1', EXPO_PUBLIC_KITCHEN_LAB: '0'}, () => {
      assert.throws(() => appConfig({config: baseExpo}), /ACCEPTANCE_BUILD_FORBIDDEN_IN_PRODUCTION/);
    });
    withEnv({...prodFlag, EXPO_PUBLIC_UNIFIED_LAB: '1'}, () => {
      assert.throws(() => appConfig({config: baseExpo}), /LAB_FLAGS_FORBIDDEN_IN_PRODUCTION/);
    });
    withEnv({...prodFlag, EXPO_PUBLIC_AUTH_API_URL: 'http://api.example.com'}, () => {
      assert.throws(() => appConfig({config: baseExpo}), /CLEARTEXT_API_URL_FORBIDDEN_IN_PRODUCTION/);
    });
    withEnv({...prodFlag, EXPO_PUBLIC_AUTH_API_URL: 'https://api.example.com'}, () => {
      assert.deepEqual(appConfig({config: baseExpo}), baseExpo);
    });
  }

  // Non-acceptance builds block leaked QA config fields
  withEnv({}, () => {
    assert.throws(() => appConfig({config: {...baseExpo, extra: {tavoraAcceptance: true}}}), /NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN/);
    assert.throws(() => appConfig({config: {...baseExpo, plugins: [...baseExpo.plugins, './plugins/acceptance-android.cjs']}}), /NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN/);
    assert.throws(() => appConfig({config: {...baseExpo, android: {...baseExpo.android, usesCleartextTraffic: true}}}), /NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN/);
    assert.throws(() => appConfig({config: {...baseExpo, android: {...baseExpo.android, networkSecurityConfig: '@xml/custom'}}}), /NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN/);
    assert.throws(() => appConfig({config: {...baseExpo, android: {package: 'id.tavora.offlineqa'}}}), /NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN/);
  });

  // Config plugin emits loopback-only XML, removes blanket usesCleartextTraffic, sets allowBackup=false, blocks prod
  const fakeAndroid = mkdtempSync(join(tmpdir(), 'tavora-cp8-plugin-'));
  const origLoad = Module._load;
  const manifestApp = {$: {'android:usesCleartextTraffic': 'true'}};
  let dangerousFn = null;
  let manifestFn = null;
  Module._load = function (request, parent, isMain) {
    if (request === 'expo/config-plugins') {
      return {
        withDangerousMod: (cfg, [, fn]) => {dangerousFn = fn; return cfg;},
        withAndroidManifest: (cfg, fn) => {manifestFn = fn; return cfg;},
        AndroidConfig: {Manifest: {getMainApplicationOrThrow: () => manifestApp}},
      };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const pluginPath = require.resolve('../rc114/app/apps/mobile/plugins/acceptance-android.cjs');
    delete require.cache[pluginPath];
    const plugin = require(pluginPath);
    const offlineEnv = {TAVORA_ACCEPTANCE_BUILD: '1', EXPO_PUBLIC_AUTH_API_URL: 'http://127.0.0.1:4310', EXPO_PUBLIC_UNIFIED_LAB: '1', EXPO_PUBLIC_OFFLINE_LAB: '1', EXPO_PUBLIC_KITCHEN_LAB: '0'};

    withEnv({...offlineEnv, EAS_BUILD_PROFILE: 'production'}, () => {
      const qaCfg = {android: {package: 'id.tavora.offlineqa'}, extra: {tavoraAcceptance: true, tavoraAcceptanceKind: 'offline'}};
      assert.throws(() => plugin(qaCfg), /ACCEPTANCE_PLUGIN_FORBIDDEN_IN_PRODUCTION/);
    });
    withEnv(offlineEnv, () => {
      const qaCfg = appConfig({config: baseExpo});
      plugin(qaCfg);
      assert.equal(typeof dangerousFn, 'function');
      assert.equal(typeof manifestFn, 'function');
      manifestFn({modResults: {}});
      assert.equal(manifestApp.$['android:usesCleartextTraffic'], undefined);
      assert.equal(manifestApp.$['android:networkSecurityConfig'], '@xml/tavora_qa_network_security_config');
      assert.equal(manifestApp.$['android:allowBackup'], 'false');
    });
  } finally {
    Module._load = origLoad;
  }
  try {
    assert.ok(dangerousFn);
    await dangerousFn({modRequest: {platformProjectRoot: fakeAndroid}});
    const xmlPath = join(fakeAndroid, 'app', 'src', 'main', 'res', 'xml', 'tavora_qa_network_security_config.xml');
    assert.ok(existsSync(xmlPath));
    const xml = readFileSync(xmlPath, 'utf8');
    assert.match(xml, /<base-config cleartextTrafficPermitted="false" \/>/);
    assert.match(xml, /<domain includeSubdomains="false">127\.0\.0\.1<\/domain>/);
    assert.match(xml, /<domain includeSubdomains="false">localhost<\/domain>/);
    assert.doesNotMatch(xml, /10\.0\.2\.2|includeSubdomains="true"/);
  } finally {
    rmSync(fakeAndroid, {recursive: true, force: true});
  }
});
