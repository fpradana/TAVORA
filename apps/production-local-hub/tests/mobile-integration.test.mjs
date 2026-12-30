// Execution D: Real API integration test proving restored CP50 mobile LocalHubEngine works end-to-end against Production Local Hub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initializeHub } from '../store.mjs';
import { startHub } from '../server.mjs';
import { LocalHubEngine } from '../../production-mobile/src/hub-engine.ts';

function sha64(s) {
  return createHash('sha256').update(s).digest('hex');
}

async function makeProtectedDir() {
  const base = mkdtempSync(join(process.env.LOCALAPPDATA || tmpdir(), 'tavora-mob-int-'));
  const priv = join(base, 'Private');
  const data = join(priv, 'Data');
  const { mkdirSync } = await import('node:fs');
  mkdirSync(priv, { recursive: true });
  if (process.platform === 'win32') {
    const { spawnSync } = await import('node:child_process');
    spawnSync('powershell.exe', [
      '-NoProfile', '-Command',
      `$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$a=[IO.Directory]::GetAccessControl('${priv}');$a.SetOwner($sid);$a.SetAccessRuleProtection($true,$false);foreach($r in $a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$a.RemoveAccessRuleAll($r)};foreach($i in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){$a.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($i,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};[IO.Directory]::SetAccessControl('${priv}',$a)`,
    ], { stdio: 'ignore' });
  }
  return { base, data };
}

test('Execution D: LocalHubEngine live API lifecycle, RBAC enforcement, and hub restart persistence', async () => {
  const { base, data } = await makeProtectedDir();
  let hub = null;
  try {
    const boot = await initializeHub(data);
    hub = await startHub({ dataDir: data, port: 0, allowSyntheticPolicyActivation: true });

    const req = async (method, path, body, token) => {
      const r = await fetch(`${hub.base}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, data: await r.json() };
    };

    const bRes = await req('POST', '/api/v1/bootstrap', {
      token: boot.token, name: 'Dapur Mobile QA', outletName: 'Kemang', displayName: 'Owner Mobile', username: 'owner', password: 'TavoraOwner!2026', timezone: 'Asia/Jakarta', mode: 'FULL',
    });
    assert.equal(bRes.status, 201, JSON.stringify(bRes.data));
    const b = bRes.data;
    const prefix = `/api/v1/tenants/${b.tenantId}/outlets/${b.outletId}`;
    const ownTok = (await req('POST', `${prefix}/login`, { username: 'owner', password: 'TavoraOwner!2026' })).data.token;

    // Create Manager & Waiter staff
    await req('POST', `${prefix}/users`, { username: 'mgr', name: 'Manager', password: 'TavoraMgr!2026', role: 'MGR' }, ownTok);
    await req('POST', `${prefix}/users`, { username: 'waiter', name: 'Waiter', password: 'TavoraWait!2026', role: 'WAIT' }, ownTok);
    const mgrTok = (await req('POST', `${prefix}/login`, { username: 'mgr', password: 'TavoraMgr!2026' })).data.token;
    const waitTok = (await req('POST', `${prefix}/login`, { username: 'waiter', password: 'TavoraWait!2026' })).data.token;

    // Configure catalog, table, and isolated synthetic test financial policy
    const curCat = (await req('GET', `${prefix}/catalog`, null, ownTok)).data;
    curCat.catalog.categories.push({ id: 'food', name: 'Makanan', active: true, parentId: null, sortOrder: 1 });
    curCat.catalog.items.push({ id: 'nasi-goreng-kampung', name: 'Nasi Goreng Kampung', active: true, sku: 'NG01', categoryId: 'food', price: 38000, groupIds: [], taxClass: 'standard' });
    const catRes = await req('POST', `${prefix}/catalog`, { expectedVersion: curCat.version, catalog: curCat.catalog }, ownTok);
    assert.equal(catRes.status, 200, JSON.stringify(catRes.data));
    await req('POST', `${prefix}/tables`, { id: 'T1', name: 'Meja 1', area: 'Indoor', capacity: 4 }, ownTok);
    const fin = (await req('POST', `${prefix}/financial-config`, {
      expectedVersion: 0, name: 'QA Synth', taxBps: 1000, serviceBps: 500, inclusive: false, basePolicy: 'TAX_AFTER_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: Date.now() + 200,
    }, ownTok)).data;
    const app = (await req('POST', `${prefix}/financial-config/approve`, {
      expectedVersion: fin.version, policyRef: 'MOB-QA-1', evidenceDigest: sha64('mob-qa'), evidenceType: 'SYNTHETIC_TEST_ONLY', roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL',
    }, mgrTok)).data;
    await new Promise(r => setTimeout(r, 250));
    await req('POST', `${prefix}/financial-config/activate`, { expectedVersion: fin.version, approvalId: app.approvalId }, ownTok);

    // 1) Owner LocalHubEngine drives full shift -> order -> KDS -> serve -> bill -> pay lifecycle
    const eng = new LocalHubEngine({
      hubUrl: hub.base, tenantId: b.tenantId, outletId: b.outletId, token: ownTok, role: 'OWN', device: null, isProduction: false,
    });
    await eng.openShift({ actorRole: 'cashier', openingCash: 200000 });
    const ord = await eng.createOrder({
      actorRole: 'waiter', source: 'WAITER', tableId: 'T1', sendToKitchen: true,
      selections: [{ itemId: 'nasi-goreng-kampung', qty: 1 }],
    });
    assert.equal(ord.status, 'IN_KITCHEN');

    const snap1 = await eng.snapshot();
    assert.equal(snap1.tickets.length, 1);
    const tkt = snap1.tickets[0];
    await eng.startKitchenPrep({ actorRole: 'kitchen', ticketId: tkt.id });
    for (const it of tkt.items) await eng.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: it.id });
    await eng.completeKitchenTicket({ actorRole: 'kitchen', ticketId: tkt.id });
    await eng.markOrderServed({ actorRole: 'waiter', orderId: ord.id });
    await eng.requestBill({ actorRole: 'waiter', orderId: ord.id });

    // 2) Role authorization check: WAIT-scoped LocalHubEngine cannot settle payment
    const waitEng = new LocalHubEngine({
      hubUrl: hub.base, tenantId: b.tenantId, outletId: b.outletId, token: waitTok, role: 'WAIT', device: null, isProduction: false,
    });
    await assert.rejects(() => waitEng.payOrder({ actorRole: 'waiter', orderId: ord.id, cashReceived: 50000 }), /ROLE_FORBIDDEN/);

    // 3) Owner/Cashier settles payment (38000 + 5% svc 1900 = 39900 + 10% tax 3990 = 43890)
    await eng.payOrder({ actorRole: 'cashier', orderId: ord.id, cashReceived: 50000 });
    const snapPaid = await eng.snapshot();
    const paid = snapPaid.orders.find(o => o.id === ord.id);
    const authoritative = (await req('GET', prefix + '/orders/' + ord.id, null, ownTok)).data;
    assert.equal(paid.payment.authority, 'LOCAL_HUB');
    assert.equal(paid.payment.receiptCode, authoritative.receipt.receiptNumber);
    assert.equal(paid.payment.cashReceived, 50000);
    assert.equal(paid.payment.changeAmount, 6110);
    assert.equal(paid.totals.subtotal, 38000);
    assert.equal(paid.totals.service, 1900);
    assert.equal(paid.totals.tax, 3990);
    assert.equal(paid.items.length, 1);
    assert.equal(snapPaid.ownerReport.paidOrderCount, 1);
    assert.equal(snapPaid.ownerReport.grossReceipts, 43890);
    assert.equal(snapPaid.ownerReport.totalCashTendered, 50000);
    assert.equal(snapPaid.ownerReport.totalChangeReturned, 6110);
    assert.equal(snapPaid.ownerReport.totalRevenue, 38000);

    // 4) Hub restart persistence check
    await hub.close();
    hub = await startHub({ dataDir: data, port: 0, allowSyntheticPolicyActivation: true });
    const ownTok2 = (await req('POST', `${prefix}/login`, { username: 'owner', password: 'TavoraOwner!2026' })).data.token;
    const engAfter = new LocalHubEngine({
      hubUrl: hub.base, tenantId: b.tenantId, outletId: b.outletId, token: ownTok2, role: 'OWN', device: null, isProduction: false,
    });
    const snapAfter = await engAfter.snapshot();
    assert.equal(snapAfter.ownerReport.paidOrderCount, 1);
    assert.equal(snapAfter.ownerReport.grossReceipts, 43890);
    assert.equal(snapAfter.activeShift?.status, 'OPEN');
  } finally {
    if (hub) await hub.close().catch(() => {});
    rmSync(base, { recursive: true, force: true });
  }
});
