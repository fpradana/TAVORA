// Mega-Sprint 1: Financial engine, operational workflows, inventory/reports & 19-step vertical slice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { initializeHub } from '../store.mjs';
import { startHub } from '../server.mjs';
import { calculateFinancials, divideRounded } from '../financial.mjs';
import { claimNewWindowsPaths } from '../windows-acl.mjs';

const ownerPw = 'Synthetic-Owner-Core-99!';
const staffPw = 'Synthetic-Staff-Core-99!';
const auth = token => ({ Authorization: `Bearer ${token}` });
const proof = device => ({ 'X-Tavora-Device-Id': device.id, 'X-Tavora-Device-Secret': device.secret });
const scopePath = s => `/api/v1/tenants/${s.tenantId}/outlets/${s.outletId}`;
const sha64 = () => randomBytes(32).toString('hex');

function protectParent(dir) {
  if (process.platform !== 'win32') return;
  const script = `$ErrorActionPreference='Stop';[Console]::InputEncoding=[Text.UTF8Encoding]::new($false);$p=[Console]::In.ReadToEnd();$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$acl=[IO.Directory]::GetAccessControl($p);$acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false);foreach($r in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$acl.RemoveAccessRuleAll($r)};foreach($id in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($id,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};[IO.Directory]::SetAccessControl($p,$acl)`;
  const r = spawnSync(join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script], { input: dir, encoding: 'utf8', windowsHide: true, timeout: 10000 });
  assert.equal(r.status, 0, r.stderr);
}

async function setupHub(t, { allowSyntheticPolicyActivation = true } = {}) {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-core-slice-'));
  const dir = join(parent, 'hub');
  let time = 1_850_000_000_000;
  let hub = null;
  const now = () => time;
  t.after(async () => { await hub?.close(); rmSync(parent, { recursive: true, force: true }); });
  protectParent(parent);
  const boot = await initializeHub(dir, { now });
  const start = async (opts = {}) => { hub = await startHub({ dataDir: dir, port: 0, now, allowSyntheticPolicyActivation, ...opts }); };
  const stop = async () => { await hub?.close(); hub = null; };
  await start();
  const call = async (route, { method = 'GET', body, headers = {} } = {}) => {
    const res = await fetch(hub.base + route, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
  const post = (route, body, headers) => call(route, { method: 'POST', body, headers });
  const bootRes = await post('/api/v1/bootstrap', {
    token: boot.token, name: 'Core Bistro', outletName: 'Central', displayName: 'Owner Core',
    username: 'owner-core', password: ownerPw, timezone: 'Asia/Jakarta', mode: 'FULL',
  });
  assert.equal(bootRes.status, 201, JSON.stringify(bootRes.data));
  const scope = bootRes.data;
  const base = scopePath(scope);
  const login = async (username, password, device) => {
    const r = await post(`${base}/login`, { username, password, ...(device ? { deviceId: device.id, deviceSecret: device.secret } : {}) });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    return r.data.token;
  };
  const ownerToken = await login('owner-core', ownerPw);
  const advance = ms => { time += ms; };
  return { dir, scope, base, now, advance, start, stop, call, post, login, ownerToken };
}

const sampleCatalog = () => ({
  categories: [
    { id: 'food', name: 'Food', active: true, parentId: null, sortOrder: 1 },
    { id: 'drinks', name: 'Drinks', active: true, parentId: null, sortOrder: 2 },
  ],
  items: [
    { id: 'nasi', name: 'Nasi Goreng', active: true, sku: 'NG01', categoryId: 'food', price: 35000, groupIds: ['addon'], taxClass: 'synth-food' },
    { id: 'teh', name: 'Es Teh', active: true, sku: 'ET01', categoryId: 'drinks', price: 15000, groupIds: [], taxClass: 'synth-drink' },
  ],
  variants: [],
  groups: [{ id: 'addon', name: 'Addon', active: true, min: 0, max: 1, defaultOptionIds: [] }],
  options: [{ id: 'telur', name: 'Telur', active: true, groupId: 'addon', price: 5000 }],
});

test('Execution B: financial engine handles rounding modes, stages, inclusive/exclusive tax, discount allocation and overflow', () => {
  assert.equal(divideRounded(5n, 2n, 'HALF_UP'), 3n);
  assert.equal(divideRounded(5n, 2n, 'HALF_EVEN'), 2n);
  assert.equal(divideRounded(7n, 2n, 'HALF_EVEN'), 4n);
  assert.equal(divideRounded(5n, 2n, 'FLOOR'), 2n);
  assert.equal(divideRounded(5n, 2n, 'CEIL'), 3n);

  // Exclusive tax after service: 35000 + 15000 = 50000; service 5% = 2500; tax 10% on 52500 = 5250; total = 57750
  const ex = calculateFinancials(
    [{ itemId: 'nasi', qty: 1, unitPrice: 35000 }, { itemId: 'teh', qty: 1, unitPrice: 15000 }],
    { version: 1, taxBps: 1000, serviceBps: 500, inclusive: false, roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL' },
  );
  assert.equal(ex.subtotalIdr, 50000);
  assert.equal(ex.serviceIdr, 2500);
  assert.equal(ex.taxIdr, 5250);
  assert.equal(ex.grandTotalIdr, 57750);

  // Inclusive tax before service: 110000 incl 10% tax => tax = 10000, grandTotal = 110000 (0% service)
  const inc = calculateFinancials(
    [{ itemId: 'nasi', qty: 1, unitPrice: 110000 }],
    { version: 2, taxBps: 1000, serviceBps: 0, inclusive: true, roundingMode: 'HALF_UP', roundingStage: 'PER_LINE', baseMode: 'TAX_BEFORE_SERVICE', discountAllocation: 'PROPORTIONAL' },
  );
  assert.equal(inc.taxIdr, 10000);
  assert.equal(inc.grandTotalIdr, 110000);

  // Proportional discount allocation across 3 equal lines: 100 IDR discount -> 34 + 33 + 33 = 100 (zero drift)
  const disc = calculateFinancials(
    [{ itemId: 'a', qty: 1, unitPrice: 1000 }, { itemId: 'b', qty: 1, unitPrice: 1000 }, { itemId: 'c', qty: 1, unitPrice: 1000 }],
    { version: 3, taxBps: 0, serviceBps: 0, inclusive: false, roundingMode: 'HALF_UP', roundingStage: 'PER_LINE', baseMode: 'TAX_BEFORE_SERVICE', discountAllocation: 'PROPORTIONAL' },
    { orderDiscountIdr: 100 },
  );
  assert.deepEqual(disc.lines.map(l => l.discountIdr), [34, 33, 33]);
  assert.equal(disc.netSalesIdr, 2900);

  // Overflow protection & invalid policy rejection
  assert.throws(() => calculateFinancials(
    [{ itemId: 'x', qty: 1_000_000, unitPrice: 10_000_000_000 }],
    { taxBps: 1000, serviceBps: 500, inclusive: false, roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL' },
  ), /FINANCIAL_OVERFLOW/);
  assert.throws(() => calculateFinancials(
    [{ itemId: 'x', qty: 1, unitPrice: 1000 }],
    { taxBps: 20000, serviceBps: 0, inclusive: false, roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL' },
  ), /INVALID_FINANCIAL_POLICY/);
});

test('Execution B: production mode blocks synthetic policy activation and enforces anti-self-approval', async t => {
  const h = await setupHub(t, { allowSyntheticPolicyActivation: false });
  const mgr = await h.post(`${h.base}/users`, { username: 'mgr-fin', name: 'Mgr', password: staffPw, role: 'MGR' }, auth(h.ownerToken));
  assert.equal(mgr.status, 201);
  const mgrToken = await h.login('mgr-fin', staffPw);

  const draft = await h.post(`${h.base}/financial-config`, {
    expectedVersion: 0, name: 'Synth Policy', taxBps: 1000, serviceBps: 500, inclusive: false,
    basePolicy: 'TAX_AFTER_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: h.now(),
  }, auth(h.ownerToken));
  assert.equal(draft.status, 200);

  // Owner cannot self-approve own draft
  const selfApp = await h.post(`${h.base}/financial-config/approve`, {
    expectedVersion: 1, policyRef: 'SYNTH-01', evidenceDigest: sha64(), evidenceType: 'SYNTHETIC_TEST_ONLY',
    roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL',
  }, auth(h.ownerToken));
  assert.equal(selfApp.status, 403);
  assert.equal(selfApp.data.code, 'SELF_APPROVAL_DENIED');

  // Manager approves synthetic draft, but production mode rejects activation
  const mgrApp = await h.post(`${h.base}/financial-config/approve`, {
    expectedVersion: 1, policyRef: 'SYNTH-01', evidenceDigest: sha64(), evidenceType: 'SYNTHETIC_TEST_ONLY',
    roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL',
  }, auth(mgrToken));
  assert.equal(mgrApp.status, 200);

  const prodAct = await h.post(`${h.base}/financial-config/activate`, {
    expectedVersion: 1, approvalId: mgrApp.data.approvalId,
  }, auth(h.ownerToken));
  assert.equal(prodAct.status, 409);
  assert.equal(prodAct.data.code, 'PRODUCTION_POLICY_APPROVAL_REQUIRED');
});

test('Execution F: full 19-step integrated restaurant vertical slice + security, concurrency, replay, refund & restart', async t => {
  const h = await setupHub(t, { allowSyntheticPolicyActivation: true });

  // 3. Configure outlet, table, catalog, ingredients & recipes
  assert.equal((await h.post(`${h.base}/tables`, { id: 'T1', name: 'Table 1', area: 'Main', capacity: 4 }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/catalog`, { expectedVersion: 0, catalog: sampleCatalog() }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/inventory/ingredients`, { id: 'beras', name: 'Beras', unit: 'g', parLevel: 500, openingQty: 1000 }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/inventory/ingredients`, { id: 'telur_ing', name: 'Telur', unit: 'pcs', parLevel: 10, openingQty: 20 }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/inventory/recipes`, { targetKind: 'ITEM', targetId: 'nasi', ingredientId: 'beras', qtyPerUnit: 150 }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/inventory/recipes`, { targetKind: 'OPTION', targetId: 'telur', ingredientId: 'telur_ing', qtyPerUnit: 1 }, auth(h.ownerToken))).status, 200);

  // 4 & 5. Enroll staff + devices, approve & activate synthetic financial policy
  assert.equal((await h.post(`${h.base}/users`, { username: 'mgr1', name: 'Manager', password: staffPw, role: 'MGR' }, auth(h.ownerToken))).status, 201);
  assert.equal((await h.post(`${h.base}/users`, { username: 'cash1', name: 'Cashier', password: staffPw, role: 'CASH' }, auth(h.ownerToken))).status, 201);
  assert.equal((await h.post(`${h.base}/users`, { username: 'wait1', name: 'Waiter', password: staffPw, role: 'WAIT' }, auth(h.ownerToken))).status, 201);
  assert.equal((await h.post(`${h.base}/users`, { username: 'kds1', name: 'Kitchen', password: staffPw, role: 'KIT' }, auth(h.ownerToken))).status, 201);

  const posDev = (await h.post(`${h.base}/devices/enroll`, { name: 'POS-1', kind: 'TERMINAL' }, auth(h.ownerToken))).data;
  const waitDev = (await h.post(`${h.base}/devices/enroll`, { name: 'WAIT-1', kind: 'WAITER' }, auth(h.ownerToken))).data;
  const kdsDev = (await h.post(`${h.base}/devices/enroll`, { name: 'KDS-1', kind: 'KDS' }, auth(h.ownerToken))).data;

  const mgrToken = await h.login('mgr1', staffPw);
  const cashToken = await h.login('cash1', staffPw, posDev);
  const waitToken = await h.login('wait1', staffPw, waitDev);
  const kdsToken = await h.login('kds1', staffPw, kdsDev);
  const cashH = { ...auth(cashToken), ...proof(posDev) };
  const waitH = { ...auth(waitToken), ...proof(waitDev) };
  const kdsH = { ...auth(kdsToken), ...proof(kdsDev) };

  // Order creation before policy activation fails closed
  const noPolicy = await h.post(`${h.base}/orders`, { orderType: 'TAKEAWAY', items: [{ itemId: 'teh', qty: 1 }] }, cashH);
  assert.equal(noPolicy.status, 409);
  assert.equal(noPolicy.data.code, 'FINANCIAL_POLICY_NOT_ACTIVE');

  assert.equal((await h.post(`${h.base}/financial-config`, {
    expectedVersion: 0, name: 'Test 5% svc 10% tax', taxBps: 1000, serviceBps: 500, inclusive: false,
    basePolicy: 'TAX_AFTER_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: h.now(),
  }, auth(h.ownerToken))).status, 200);
  const finApp = (await h.post(`${h.base}/financial-config/approve`, {
    expectedVersion: 1, policyRef: 'TEST-POL-1', evidenceDigest: sha64(), evidenceType: 'SYNTHETIC_TEST_ONLY',
    roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL',
  }, auth(mgrToken))).data;
  const finAct = await h.post(`${h.base}/financial-config/activate`, { expectedVersion: 1, approvalId: finApp.approvalId }, auth(h.ownerToken));
  assert.equal(finAct.status, 200);
  assert.equal(finAct.data.activeNow, true);

  // 6. Open shift (with idempotency check)
  const shiftRes = await h.post(`${h.base}/shifts/open`, { commandId: 'shf-1', openingFloatIdr: 500000 }, cashH);
  assert.equal(shiftRes.status, 200);
  const shiftId = shiftRes.data.shiftId;
  // Exact replay returns same shift
  const shiftReplay = await h.post(`${h.base}/shifts/open`, { commandId: 'shf-1', openingFloatIdr: 500000 }, cashH);
  assert.equal(shiftReplay.data.shiftId, shiftId);
  // Changed payload with same commandId rejected
  const shiftMismatch = await h.post(`${h.base}/shifts/open`, { commandId: 'shf-1', openingFloatIdr: 600000 }, cashH);
  assert.equal(shiftMismatch.status, 409);
  assert.equal(shiftMismatch.data.code, 'IDEMPOTENCY_PAYLOAD_MISMATCH');

  // 7. Create dine-in order (waiter) + client price tampering rejected
  const clientPrice = await h.post(`${h.base}/orders`, { orderType: 'DINE_IN', tableId: 'T1', items: [{ itemId: 'nasi', qty: 1, price: 1 }] }, waitH);
  assert.equal(clientPrice.status, 400);
  assert.equal(clientPrice.data.code, 'CLIENT_PRICE_FORBIDDEN');

  const createRes = await h.post(`${h.base}/orders`, {
    commandId: 'ord-1', expectedCatalogVersion: 1, orderType: 'DINE_IN', tableId: 'T1',
    items: [{ itemId: 'nasi', qty: 1, optionIds: ['telur'] }],
  }, waitH);
  assert.equal(createRes.status, 200, JSON.stringify(createRes.data));
  const orderId = createRes.data.id;
  assert.equal(createRes.data.totals.subtotalIdr, 40000);

  // 8. Add item (Es Teh, goes to BAR station) + hold/recall check
  assert.equal((await h.post(`${h.base}/orders/${orderId}/hold`, {}, waitH)).data.status, 'HELD');
  assert.equal((await h.post(`${h.base}/orders/${orderId}/recall`, {}, waitH)).data.status, 'OPEN');
  const added = await h.post(`${h.base}/orders/${orderId}/items`, {
    commandId: 'add-1', expectedVersion: 3, items: [{ itemId: 'teh', qty: 1 }],
  }, waitH);
  assert.equal(added.status, 200, JSON.stringify(added.data));
  assert.equal(added.data.totals.subtotalIdr, 55000);
  // 55000 * 5% = 2750; (55000+2750)*10% = 5775; grand = 63525
  assert.equal(added.data.totals.grandTotalIdr, 63525);

  // 9. Send order to kitchen -> 2 station tickets (KITCHEN + BAR)
  const sent = await h.post(`${h.base}/orders/${orderId}/send-kitchen`, { commandId: 'kds-send-1' }, waitH);
  assert.equal(sent.status, 200);
  assert.equal(sent.data.tickets.length, 2);
  const kitchenTickets = (await h.call(`${h.base}/kitchen/tickets?station=KITCHEN`, { headers: kdsH })).data;
  const barTickets = (await h.call(`${h.base}/kitchen/tickets?station=BAR`, { headers: kdsH })).data;
  assert.equal(kitchenTickets.length, 1);
  assert.equal(barTickets.length, 1);

  // 10. Complete kitchen tickets (enforcing KITCHEN_ITEMS_INCOMPLETE guard)
  for (const ticket of [...kitchenTickets, ...barTickets]) {
    assert.equal((await h.post(`${h.base}/kitchen/tickets/${ticket.id}/start`, {}, kdsH)).status, 200);
    const premature = await h.post(`${h.base}/kitchen/tickets/${ticket.id}/complete`, {}, kdsH);
    assert.equal(premature.status, 409);
    assert.equal(premature.data.code, 'KITCHEN_ITEMS_INCOMPLETE');
    for (const item of ticket.items) {
      assert.equal((await h.post(`${h.base}/kitchen/tickets/${ticket.id}/items/${item.id}/ready`, {}, kdsH)).status, 200);
    }
    assert.equal((await h.post(`${h.base}/kitchen/tickets/${ticket.id}/complete`, {}, kdsH)).status, 200);
  }

  // 11 & 12. Serve order & request bill
  assert.equal((await h.post(`${h.base}/orders/${orderId}/serve`, {}, waitH)).data.status, 'SERVED');
  assert.equal((await h.post(`${h.base}/orders/${orderId}/request-bill`, {}, waitH)).data.status, 'BILL_REQUESTED');

  // 13 & 14. Underpayment rejected, then settle split tender (CASH 50000 + MANUAL_QRIS 20000 -> change 6475)
  const under = await h.post(`${h.base}/orders/${orderId}/pay`, { tenders: [{ method: 'CASH', amountIdr: 50000 }] }, cashH);
  assert.equal(under.status, 400);
  assert.equal(under.data.code, 'UNDERPAYMENT');

  const payRes = await h.post(`${h.base}/orders/${orderId}/pay`, {
    commandId: 'pay-1',
    tenders: [{ method: 'CASH', amountIdr: 50000 }, { method: 'MANUAL_QRIS', amountIdr: 20000 }],
  }, cashH);
  assert.equal(payRes.status, 200, JSON.stringify(payRes.data));
  assert.equal(payRes.data.changeIdr, 6475);
  assert.equal(payRes.data.receipt.snapshot.totals.grandTotalIdr, 63525);

  // 15. Verify stock effects (beras: 1000 - 150 = 850; telur_ing: 20 - 1 = 19)
  const ings = (await h.call(`${h.base}/inventory/ingredients`, { headers: auth(h.ownerToken) })).data;
  assert.equal(ings.find(i => i.id === 'beras').balance, 850);
  assert.equal(ings.find(i => i.id === 'telur_ing').balance, 19);

  // Waste + reversal + stock count
  const waste = await h.post(`${h.base}/inventory/waste`, { ingredientId: 'beras', qty: 50, reason: 'Spilled' }, auth(mgrToken));
  assert.equal(waste.data.balance, 800);
  const rev = await h.post(`${h.base}/inventory/movements/${waste.data.movementId}/reverse`, { reason: 'Entered twice' }, auth(mgrToken));
  assert.equal(rev.data.balance, 850);
  const count = await h.post(`${h.base}/inventory/stock-count`, { ingredientId: 'beras', countedQty: 840, reason: 'Daily count' }, auth(mgrToken));
  assert.equal(count.data.adjustmentDelta, -10);

  // Cash movement + controlled refund (anti-self-approval & duplication guard)
  assert.equal((await h.post(`${h.base}/shifts/${shiftId}/cash-movement`, { commandId: 'cm-1', kind: 'CASH_OUT', amountIdr: 10000, reason: 'Ice purchase' }, cashH)).status, 200);
  const refReq = await h.post(`${h.base}/orders/${orderId}/approvals`, { kind: 'REFUND', amountIdr: 10000, reason: 'Partial goodwill' }, cashH);
  assert.equal(refReq.status, 200);
  assert.equal((await h.post(`${h.base}/approvals/${refReq.data.approvalId}/decide`, { approve: true }, auth(mgrToken))).status, 200);
  const refExec = await h.post(`${h.base}/orders/${orderId}/refund`, { commandId: 'ref-1', approvalId: refReq.data.approvalId, method: 'CASH' }, cashH);
  assert.equal(refExec.status, 200);
  // Duplicate refund with same approvalId rejected
  const refDup = await h.post(`${h.base}/orders/${orderId}/refund`, { commandId: 'ref-2', approvalId: refReq.data.approvalId, method: 'CASH' }, cashH);
  assert.equal(refDup.status, 409);
  assert.equal(refDup.data.code, 'REFUND_ALREADY_EXECUTED');

  // 16. Close shift & verify closed-shift immutability
  // Expected cash = 500000 + (50000 - 6475) - 10000 (refund) - 10000 (cash_out) = 523525
  const closeRes = await h.post(`${h.base}/shifts/${shiftId}/close`, { commandId: 'cls-1', actualCashIdr: 523525 }, cashH);
  assert.equal(closeRes.status, 200, JSON.stringify(closeRes.data));
  assert.equal(closeRes.data.expectedCashIdr, 523525);
  assert.equal(closeRes.data.varianceIdr, 0);
  // Mutating closed shift rejected
  const closedMove = await h.post(`${h.base}/shifts/${shiftId}/cash-movement`, { kind: 'CASH_IN', amountIdr: 1000, reason: 'Late' }, cashH);
  assert.equal(closedMove.status, 409);
  assert.equal(closedMove.data.code, 'CLOSED_SHIFT_IMMUTABLE');

  // 17. Reconcile Manager/Owner reports
  const salesRep = (await h.call(`${h.base}/reports/sales`, { headers: auth(h.ownerToken) })).data;
  assert.equal(salesRep.paidOrderCount, 1);
  assert.equal(salesRep.productSalesIdr, 55000);
  assert.equal(salesRep.serviceChargeIdr, 2750);
  assert.equal(salesRep.taxIdr, 5775);
  assert.equal(salesRep.grossReceiptsIdr, 63525);
  assert.equal(salesRep.refundsIdr, 10000);
  assert.equal(salesRep.netReceiptsAfterRefundsIdr, 53525);

  const payRep = (await h.call(`${h.base}/reports/payments`, { headers: auth(h.ownerToken) })).data;
  assert.equal(payRep.totalNetCollectedIdr, 63525);

  const shiftRep = (await h.call(`${h.base}/reports/cash-reconciliation`, { headers: auth(h.ownerToken) })).data;
  assert.equal(shiftRep.shifts[0].expectedCashIdr, 523525);
  assert.equal(shiftRep.shifts[0].varianceIdr, 0);

  // Cross-scope access denied
  const wrongTenant = await h.call(`/api/v1/tenants/${randomUUID()}/outlets/${h.scope.outletId}/reports/sales`, { headers: auth(h.ownerToken) });
  assert.equal(wrongTenant.status, 403);

  // 18 & 19. Restart hub, verify persistence, session invalidation, and replay protection
  await h.stop();
  await h.start();
  // Old token revoked on restart
  assert.equal((await h.call(`${h.base}/reports/sales`, { headers: auth(h.ownerToken) })).status, 401);
  const freshOwner = await h.login('owner-core', ownerPw);
  const freshCash = await h.login('cash1', staffPw, posDev);
  const afterSales = (await h.call(`${h.base}/reports/sales`, { headers: auth(freshOwner) })).data;
  assert.equal(afterSales.grossReceiptsIdr, 63525);
  // Idempotent replay survives restart without duplicate mutation
  const replayPay = await h.post(`${h.base}/orders/${orderId}/pay`, {
    commandId: 'pay-1',
    tenders: [{ method: 'CASH', amountIdr: 50000 }, { method: 'MANUAL_QRIS', amountIdr: 20000 }],
  }, { ...auth(freshCash), ...proof(posDev) });
  assert.equal(replayPay.status, 200);
  assert.equal(replayPay.data.receipt.receiptNumber, payRes.data.receipt.receiptNumber);
});

test('Execution C/F: stale approval snapshot, split/merge orders, void approval and concurrent payment rejection', async t => {
  const h = await setupHub(t, { allowSyntheticPolicyActivation: true });
  assert.equal((await h.post(`${h.base}/catalog`, { expectedVersion: 0, catalog: sampleCatalog() }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/users`, { username: 'mgr2', name: 'Mgr', password: staffPw, role: 'MGR' }, auth(h.ownerToken))).status, 201);
  assert.equal((await h.post(`${h.base}/users`, { username: 'cash2', name: 'Cash', password: staffPw, role: 'CASH' }, auth(h.ownerToken))).status, 201);
  const posDev = (await h.post(`${h.base}/devices/enroll`, { name: 'POS-2', kind: 'TERMINAL' }, auth(h.ownerToken))).data;
  const mgrToken = await h.login('mgr2', staffPw);
  const cashH = { ...auth(await h.login('cash2', staffPw, posDev)), ...proof(posDev) };

  assert.equal((await h.post(`${h.base}/financial-config`, {
    expectedVersion: 0, name: 'Zero tax', taxBps: 0, serviceBps: 0, inclusive: false,
    basePolicy: 'TAX_BEFORE_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: h.now(),
  }, auth(h.ownerToken))).status, 200);
  const app = (await h.post(`${h.base}/financial-config/approve`, {
    expectedVersion: 1, policyRef: 'ZERO-1', evidenceDigest: sha64(), evidenceType: 'SYNTHETIC_TEST_ONLY',
    roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_BEFORE_SERVICE', discountAllocation: 'PROPORTIONAL',
  }, auth(mgrToken))).data;
  assert.equal((await h.post(`${h.base}/financial-config/activate`, { expectedVersion: 1, approvalId: app.approvalId }, auth(h.ownerToken))).status, 200);
  assert.equal((await h.post(`${h.base}/shifts/open`, { openingFloatIdr: 100000 }, cashH)).status, 200);

  // Create order with 2 items, request discount approval, mutate order -> approval becomes STALE_APPROVAL_SNAPSHOT
  const o1 = (await h.post(`${h.base}/orders`, { orderType: 'TAKEAWAY', items: [{ itemId: 'nasi', qty: 1 }, { itemId: 'teh', qty: 1 }] }, cashH)).data;
  const discReq = (await h.post(`${h.base}/orders/${o1.id}/approvals`, { kind: 'DISCOUNT', amountIdr: 5000, reason: 'Promo' }, cashH)).data;
  assert.equal((await h.post(`${h.base}/orders/${o1.id}/items`, { expectedVersion: 1, items: [{ itemId: 'teh', qty: 1 }] }, cashH)).status, 200);
  const staleDecide = await h.post(`${h.base}/approvals/${discReq.approvalId}/decide`, { approve: true }, auth(mgrToken));
  assert.equal(staleDecide.status, 409);
  assert.equal(staleDecide.data.code, 'STALE_APPROVAL_SNAPSHOT');

  // Split order -> merge back -> concurrent payment settles exactly once
  const refreshed = (await h.call(`${h.base}/orders/${o1.id}`, { headers: cashH })).data;
  const splitRes = await h.post(`${h.base}/orders/${o1.id}/split`, { itemIds: [refreshed.items[0].id] }, cashH);
  assert.equal(splitRes.status, 200);
  const merged = await h.post(`${h.base}/orders/merge`, { targetOrderId: o1.id, sourceOrderId: splitRes.data.splitOrder.id }, cashH);
  assert.equal(merged.status, 200);
  assert.equal(merged.data.totals.grandTotalIdr, 65000);

  const race = await Promise.all([
    h.post(`${h.base}/orders/${o1.id}/pay`, { tenders: [{ method: 'CASH', amountIdr: 70000 }] }, cashH),
    h.post(`${h.base}/orders/${o1.id}/pay`, { tenders: [{ method: 'CASH', amountIdr: 70000 }] }, cashH),
  ]);
  assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);

  // Void approval on open order
  const o2 = (await h.post(`${h.base}/orders`, { orderType: 'TAKEAWAY', items: [{ itemId: 'teh', qty: 1 }] }, cashH)).data;
  const voidReq = (await h.post(`${h.base}/orders/${o2.id}/approvals`, { kind: 'VOID', reason: 'Guest cancelled' }, cashH)).data;
  assert.equal((await h.post(`${h.base}/approvals/${voidReq.approvalId}/decide`, { approve: true }, auth(mgrToken))).status, 200);
  assert.equal((await h.call(`${h.base}/orders/${o2.id}`, { headers: cashH })).data.status, 'VOIDED');

  // Partial failure rollback check via DB trigger on receipt insert
  const o3 = (await h.post(`${h.base}/orders`, { orderType: 'TAKEAWAY', items: [{ itemId: 'teh', qty: 1 }] }, cashH)).data;
  await h.stop();
  const db = new DatabaseSync(join(h.dir, 'hub.sqlite'));
  db.exec("CREATE TRIGGER fail_receipt BEFORE INSERT ON hub_receipts BEGIN SELECT RAISE(ABORT,'FAIL_RECEIPT'); END");
  db.close();
  claimNewWindowsPaths(['hub.sqlite', 'hub.sqlite-wal', 'hub.sqlite-shm', 'hub.sqlite-journal'].map(n => join(h.dir, n)).filter(p => existsSync(p)));
  await h.start();
  const freshCash = { ...auth(await h.login('cash2', staffPw, posDev)), ...proof(posDev) };
  const failedPay = await h.post(`${h.base}/orders/${o3.id}/pay`, { tenders: [{ method: 'CASH', amountIdr: 20000 }] }, freshCash);
  assert.equal(failedPay.status, 503);
  // Order must still be OPEN (transaction rolled back cleanly)
  assert.equal((await h.call(`${h.base}/orders/${o3.id}`, { headers: freshCash })).data.status, 'OPEN');
});
