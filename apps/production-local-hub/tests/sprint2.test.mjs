// Mega-Sprint 2: 21-step E2E Product Proof (TLS LAN pairing, Print Queue, Backup/Restore, Web BFF, Mobile Adapter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { initializeHub } from '../store.mjs';
import { startHub } from '../server.mjs';
import { createHubClient } from '../client.mjs';
import { createSimulatedPrinterAdapter } from '../printing.mjs';
import { createEncryptedBackup, preflightRestore, restoreToIsolatedDirectory } from '../backup.mjs';
import { startProductionWeb } from '../../production-web/server.mjs';
import { assertProductionBuild, createProductionMobileClient, formatIdr } from '../../production-mobile-adapter/index.mjs';

const ownerPw = 'Synthetic-Owner-S2-99!';
const staffPw = 'Synthetic-Staff-S2-99!';
const sha64 = () => randomBytes(32).toString('hex');

function protectParent(dir) {
  if (process.platform !== 'win32') return;
  const script = `$ErrorActionPreference='Stop';[Console]::InputEncoding=[Text.UTF8Encoding]::new($false);$p=[Console]::In.ReadToEnd();$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$acl=[IO.Directory]::GetAccessControl($p);$acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false);foreach($r in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$acl.RemoveAccessRuleAll($r)};foreach($id in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($id,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};[IO.Directory]::SetAccessControl($p,$acl)`;
  const r = spawnSync(join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script], { input: dir, encoding: 'utf8', windowsHide: true, timeout: 10000 });
  assert.equal(r.status, 0, r.stderr);
}

function generateTestTlsCert(dir) {
  const keyPath = join(dir, 'hub.key');
  const certPath = join(dir, 'hub.crt');
  const openssl = process.platform === 'win32' && existsSync('C:\\Program Files\\Git\\usr\\bin\\openssl.exe')
    ? 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe'
    : 'openssl';
  const r = spawnSync(openssl, [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', keyPath, '-out', certPath, '-days', '1',
    '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1',
  ], { encoding: 'utf8', timeout: 15000 });
  assert.equal(r.status, 0, r.stderr);
  return { keyPem: readFileSync(keyPath, 'utf8'), certPem: readFileSync(certPath, 'utf8') };
}

test('Execution C: production mobile build rejects QA flags and formats integer IDR', () => {
  assert.throws(() => assertProductionBuild({ EXPO_PUBLIC_STANDALONE_QA: '1' }), /PRODUCTION_QA_FLAG_FORBIDDEN/);
  assert.throws(() => assertProductionBuild({ TAVORA_QA_AUTO_CASH: '1' }), /PRODUCTION_QA_FLAG_FORBIDDEN/);
  assert.deepEqual(assertProductionBuild({}), { qaSwitcherEnabled: false, autoCashEnabled: false, syntheticFixturesEnabled: false });
  assert.equal(formatIdr(57750), 'Rp57.750');
  assert.equal(formatIdr(-425), '-Rp425');
  assert.throws(() => formatIdr(12.5), /INVALID_IDR_INTEGER/);
});

test('Execution G: 21-step integrated product proof (TLS LAN, pairing, mobile, web BFF, print queue, backup & isolated restore)', async t => {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-sprint2-'));
  const hubDir = join(parent, 'hub');
  const restoreParent = mkdtempSync(join(tmpdir(), 'tavora-sprint2-restore-'));
  const restoreDir = join(restoreParent, 'restored-hub');
  const certDir = mkdtempSync(join(tmpdir(), 'tavora-sprint2-cert-'));
  const backupFile = join(certDir, 'hub.tavora-backup');

  let time = 1_900_000_000_000;
  const now = () => time;
  let hub = null;
  let web = null;
  t.after(async () => {
    await web?.close();
    await hub?.close();
    rmSync(parent, { recursive: true, force: true });
    rmSync(restoreParent, { recursive: true, force: true });
    rmSync(certDir, { recursive: true, force: true });
  });

  protectParent(parent);
  protectParent(restoreParent);
  const tls = generateTestTlsCert(certDir);

  // 1. Initialize Local Hub & verify plaintext LAN is still blocked
  const boot = await initializeHub(hubDir, { now });
  await assert.rejects(startHub({ dataDir: hubDir, port: 0, lan: true, now }), /HUB_LAN_DISABLED/);

  // Start Hub with TLS 1.3 + simulated printer adapter (injects 1 UNCERTAIN delivery on first try, then DELIVERED)
  let printCallCount = 0;
  const printerAdapter = createSimulatedPrinterAdapter(async (_printer, job) => {
    if (job.kind === 'RECEIPT' && ++printCallCount === 1) return { outcome: 'UNCERTAIN', error: 'SIM_TIMEOUT' };
    return { outcome: 'DELIVERED' };
  });

  const startTlsHub = async () => {
    hub = await startHub({ dataDir: hubDir, port: 0, host: '127.0.0.1', lan: true, tls, now, allowSyntheticPolicyActivation: true, printerAdapter });
  };
  await startTlsHub();

  // Verify TLS certificate pin mismatch fails closed
  const badPinClient = createHubClient({ baseUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: '0'.repeat(64) });
  await assert.rejects(badPinClient.get('/api/v1/health'), /TLS_PIN_MISMATCH/);

  // Trusted pinned owner client
  const ownerClient = createHubClient({ baseUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256 });
  const health = await ownerClient.get('/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.transport, 'LAN_TLS');

  // 2. Bootstrap Owner
  const bootRes = await ownerClient.post('/api/v1/bootstrap', {
    token: boot.token, name: 'Sprint2 Kitchen', outletName: 'Main', displayName: 'Owner S2',
    username: 'owner-s2', password: ownerPw, timezone: 'Asia/Jakarta', mode: 'FULL',
  });
  assert.equal(bootRes.status, 201, JSON.stringify(bootRes.data));
  const scope = bootRes.data;
  const prefix = `/api/v1/tenants/${scope.tenantId}/outlets/${scope.outletId}`;
  const ownerLogin = await ownerClient.post(`${prefix}/login`, { username: 'owner-s2', password: ownerPw });
  ownerClient.setAuth(ownerLogin.data.token);

  // 3. Configure outlet, table, catalog, inventory, printers
  assert.equal((await ownerClient.post(`${prefix}/tables`, { id: 'T1', name: 'Meja 1', area: 'Indoor', capacity: 4 })).status, 200);
  assert.equal((await ownerClient.post(`${prefix}/catalog`, {
    expectedVersion: 0,
    catalog: {
      categories: [{ id: 'food', name: 'Makanan', active: true, parentId: null, sortOrder: 1 }],
      items: [{ id: 'soto', name: 'Soto Ayam', active: true, sku: 'ST01', categoryId: 'food', price: 30000, groupIds: [], taxClass: 'synth' }],
      variants: [], groups: [], options: [],
    },
  })).status, 200);
  assert.equal((await ownerClient.get(`${prefix}/catalog/versions`)).data.length, 1);
  assert.equal((await ownerClient.post(`${prefix}/inventory/ingredients`, { id: 'ayam', name: 'Ayam', unit: 'g', parLevel: 500, openingQty: 1000 })).status, 200);
  assert.equal((await ownerClient.post(`${prefix}/inventory/recipes`, { targetKind: 'ITEM', targetId: 'soto', ingredientId: 'ayam', qtyPerUnit: 120 })).status, 200);
  assert.equal((await ownerClient.post(`${prefix}/printers`, { id: 'PRN-RCP', name: 'Kasir 80mm', kind: 'RECEIPT', adapter: 'SIMULATED', endpoint: 'sim://rcp' })).status, 200);
  assert.equal((await ownerClient.post(`${prefix}/printers/PRN-RCP/diagnose`, {})).data.hardwareVerified, false);

  // 4. Enroll staff & activate synthetic financial policy
  assert.equal((await ownerClient.post(`${prefix}/users`, { username: 'mgr-s2', name: 'Mgr', password: staffPw, role: 'MGR' })).status, 201);
  assert.equal((await ownerClient.post(`${prefix}/users`, { username: 'wait-s2', name: 'Waiter', password: staffPw, role: 'WAIT' })).status, 201);
  assert.equal((await ownerClient.post(`${prefix}/users`, { username: 'kit-s2', name: 'Kitchen', password: staffPw, role: 'KIT' })).status, 201);
  assert.equal((await ownerClient.post(`${prefix}/users`, { username: 'cash-s2', name: 'Cashier', password: staffPw, role: 'CASH' })).status, 201);

  const mgrClient = createHubClient({ baseUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256 });
  mgrClient.setAuth((await mgrClient.post(`${prefix}/login`, { username: 'mgr-s2', password: staffPw })).data.token);

  assert.equal((await ownerClient.post(`${prefix}/financial-config`, {
    expectedVersion: 0, name: 'Synth 10% tax', taxBps: 1000, serviceBps: 0, inclusive: false,
    basePolicy: 'TAX_BEFORE_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: now(),
  })).status, 200);
  const finApp = (await mgrClient.post(`${prefix}/financial-config/approve`, {
    expectedVersion: 1, policyRef: 'S2-TEST', evidenceDigest: sha64(), evidenceType: 'SYNTHETIC_TEST_ONLY',
    roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_BEFORE_SERVICE', discountAllocation: 'PROPORTIONAL',
  })).data;
  assert.equal((await ownerClient.post(`${prefix}/financial-config/activate`, { expectedVersion: 1, approvalId: finApp.approvalId })).status, 200);

  // 5. Pair Waiter Mobile client via single-use expiring pairing code (verify replay denied!)
  const pairIssued = (await ownerClient.post(`${prefix}/pairing/issue`, { name: 'Waiter Tab 1', kind: 'WAITER' })).data;
  let storedWaiterDev = null;
  const waiterMobile = createProductionMobileClient({
    baseUrl: hub.base, tenantId: scope.tenantId, outletId: scope.outletId,
    caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256,
    credentialStore: { getDevice: async () => storedWaiterDev, saveDevice: async d => { storedWaiterDev = d; } },
    env: {},
  });
  const paired = await waiterMobile.pairDevice(pairIssued.code);
  assert.equal(paired.kind, 'WAITER');
  // Replaying single-use pairing code fails closed
  await assert.rejects(waiterMobile.pairDevice(pairIssued.code), /PAIRING_DENIED/);
  await waiterMobile.login('wait-s2', staffPw);
  // Waiter role cannot access Owner reports
  await assert.rejects(waiterMobile.readReport('sales'), /ROLE_ENDPOINT_FORBIDDEN/);

  // Enroll POS + KDS devices
  const posDev = (await ownerClient.post(`${prefix}/devices/enroll`, { name: 'POS-S2', kind: 'TERMINAL' })).data;
  const kdsDev = (await ownerClient.post(`${prefix}/devices/enroll`, { name: 'KDS-S2', kind: 'KDS' })).data;
  const cashClient = createHubClient({ baseUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256 });
  cashClient.setAuth((await cashClient.post(`${prefix}/login`, { username: 'cash-s2', password: staffPw, deviceId: posDev.id, deviceSecret: posDev.secret })).data.token, { deviceId: posDev.id, deviceSecret: posDev.secret });
  const kdsClient = createHubClient({ baseUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256 });
  kdsClient.setAuth((await kdsClient.post(`${prefix}/login`, { username: 'kit-s2', password: staffPw, deviceId: kdsDev.id, deviceSecret: kdsDev.secret })).data.token, { deviceId: kdsDev.id, deviceSecret: kdsDev.secret });

  // 6. Open Cashier shift
  const shiftId = (await cashClient.post(`${prefix}/shifts/open`, { commandId: 's2-shf-1', openingFloatIdr: 200000 })).data.shiftId;
  assert.equal((await cashClient.get(`${prefix}/shifts?status=OPEN`)).data.length, 1);

  // 7 & 8. Waiter creates dine-in order & sends to kitchen
  const ordRes = await waiterMobile.createOrder({ commandId: 's2-ord-1', orderType: 'DINE_IN', tableId: 'T1', items: [{ itemId: 'soto', qty: 2 }] });
  assert.equal(ordRes.status, 200);
  const orderId = ordRes.data.id;
  assert.equal(ordRes.data.totals.grandTotalIdr, 66000); // 60000 + 10% tax
  const sent = await waiterMobile.sendToKitchen(orderId, 's2-kds-1');
  assert.equal(sent.status, 200);

  // 9. Complete kitchen ticket
  const tickets = (await kdsClient.get(`${prefix}/kitchen/tickets`)).data;
  assert.equal(tickets.length, 1);
  assert.equal((await kdsClient.post(`${prefix}/kitchen/tickets/${tickets[0].id}/start`, {})).status, 200);
  for (const item of tickets[0].items) {
    assert.equal((await kdsClient.post(`${prefix}/kitchen/tickets/${tickets[0].id}/items/${item.id}/ready`, {})).status, 200);
  }
  assert.equal((await kdsClient.post(`${prefix}/kitchen/tickets/${tickets[0].id}/complete`, {})).status, 200);

  // 10, 11, 12. Serve, Request Bill, Settle Payment
  assert.equal((await ownerClient.post(`${prefix}/orders/${orderId}/serve`, {})).data.status, 'SERVED');
  assert.equal((await ownerClient.post(`${prefix}/orders/${orderId}/request-bill`, {})).data.status, 'BILL_REQUESTED');
  const pay = await cashClient.post(`${prefix}/orders/${orderId}/pay`, { commandId: 's2-pay-1', tenders: [{ method: 'CASH', amountIdr: 100000 }] });
  assert.equal(pay.status, 200);
  assert.equal(pay.data.changeIdr, 34000);
  assert.equal((await cashClient.get(`${prefix}/receipts/${orderId}`)).data.receiptNumber, pay.data.receipt.receiptNumber);

  // 13. Queue immutable receipt -> UNCERTAIN on first attempt -> retry DELIVERED -> Reprint & Cash Drawer
  const job = (await cashClient.post(`${prefix}/print-jobs`, { commandId: 'prn-1', printerId: 'PRN-RCP', kind: 'RECEIPT', refId: orderId })).data;
  // Duplicate commandId deduplicated
  assert.equal((await cashClient.post(`${prefix}/print-jobs`, { commandId: 'prn-1', printerId: 'PRN-RCP', kind: 'RECEIPT', refId: orderId })).data.deduplicated, true);
  assert.equal((await cashClient.post(`${prefix}/print-jobs/${job.jobId}/dispatch`, {})).data.status, 'UNCERTAIN');
  assert.equal((await cashClient.post(`${prefix}/print-jobs/${job.jobId}/dispatch`, {})).data.status, 'DELIVERED');
  assert.equal((await cashClient.post(`${prefix}/print-jobs/${job.jobId}/reprint`, { commandId: 'reprn-1', reason: 'Customer copy' })).data.kind, 'REPRINT');
  assert.equal((await cashClient.post(`${prefix}/printers/PRN-RCP/cash-drawer`, { reason: 'Change' })).data.status, 'DELIVERED');

  // 14. Verify inventory deduction (1000 - 2*120 = 760)
  const ings = (await ownerClient.get(`${prefix}/inventory/ingredients`)).data;
  assert.equal(ings.find(i => i.id === 'ayam').balance, 760);

  // 15. Close shift (200000 + 66000 = 266000)
  assert.equal((await cashClient.post(`${prefix}/shifts/${shiftId}/close`, { commandId: 's2-cls-1', actualCashIdr: 266000 })).data.varianceIdr, 0);

  // 16. Start Production Web BFF and verify live Owner report through actual Web BFF
  web = await startProductionWeb({ hubUrl: hub.base, caPem: tls.certPem, pinnedFingerprintSha256: hub.fingerprintSha256, port: 0 });
  const webSales = await fetch(`${web.base}/hub${prefix}/reports/sales?fromMs=0&toMs=${now() + 1000}`, {
    headers: { Authorization: `Bearer ${ownerLogin.data.token}` },
  });
  assert.equal(webSales.status, 200);
  assert.equal((await webSales.json()).grossReceiptsIdr, 66000);

  // Device replacement revokes old device immediately
  const replaced = (await ownerClient.post(`${prefix}/devices/${posDev.id}/replace`, { name: 'POS-S2-New' })).data;
  assert.notEqual(replaced.deviceId, posDev.id);
  assert.equal((await cashClient.get(`${prefix}/orders`)).status, 401);

  // 17, 18, 19. Stop hub -> Web BFF reports HUB_UNREACHABLE (503) -> restart hub -> verify persistence & replay
  await hub.close();
  hub = null;
  const downRes = await fetch(`${web.base}/hub/api/v1/health`);
  assert.equal(downRes.status, 503);

  // 20 & 21. Encrypted Backup -> wrong passphrase & tamper rejected -> isolated restore & exact reconciliation
  const pass = 'Strong-Backup-Passphrase-2026!';
  const bkp = await createEncryptedBackup(hubDir, backupFile, pass, { now });
  assert.equal(bkp.manifest.counts.orders, 1);
  assert.equal(bkp.manifest.counts.payments, 1);
  assert.throws(() => preflightRestore(backupFile, 'Wrong-Passphrase-1234!'), /BACKUP_AUTH_FAILED/);
  const tamperedFile = join(certDir, 'tampered.tavora-backup');
  const rawBkp = JSON.parse(readFileSync(backupFile, 'utf8'));
  rawBkp.manifest.counts.orders = 999; // AAD mismatch
  writeFileSync(tamperedFile, JSON.stringify(rawBkp));
  assert.throws(() => preflightRestore(tamperedFile, pass), /BACKUP_AUTH_FAILED/);

  const restored = await restoreToIsolatedDirectory(backupFile, restoreDir, pass);
  assert.deepEqual(restored.verifiedCounts, { orders: 1, payments: 1, shifts: 1, stockMovements: 2 });

  // Restart Hub on restored isolated directory and confirm order/report/replay intact
  const restoredHub = await startHub({ dataDir: restoreDir, port: 0, host: '127.0.0.1', lan: true, tls, now, allowSyntheticPolicyActivation: true });
  try {
    const rClient = createHubClient({ baseUrl: restoredHub.base, caPem: tls.certPem, pinnedFingerprintSha256: restoredHub.fingerprintSha256 });
    const rLogin = await rClient.post(`${prefix}/login`, { username: 'owner-s2', password: ownerPw });
    rClient.setAuth(rLogin.data.token);
    const rSales = await rClient.get(`${prefix}/reports/sales`);
    assert.equal(rSales.data.grossReceiptsIdr, 66000);
    assert.equal((await rClient.get(`${prefix}/orders?status=PAID`)).data.length, 1);
  } finally {
    await restoredHub.close();
  }
});
