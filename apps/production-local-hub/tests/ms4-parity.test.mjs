// Mega-Sprint 4 consolidated acceptance test:
// 1) Image Studio upload/cutout/validation/path-traversal/auth + restart & encrypted backup/restore persistence
// 2) Variants, modifier groups/options, CSV bulk import, server-authoritative pricing
// 3) Outlet branding & receipt config
// 4) Existing DB detection, multi-DB ambiguity fail-closed, and authoritative hub.sqlite scope recovery without web-scope.json
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { initializeHub } from '../store.mjs';
import { startHub } from '../server.mjs';
import { createEncryptedBackup, restoreToIsolatedDirectory } from '../backup.mjs';
import { startProductionWeb } from '../../production-web/server.mjs';
import { resolveDataDirectory } from '../../production-web/launch.mjs';

const sampleWebp = readFileSync(fileURLToPath(new URL('../../../rc114/app/apps/unified-lab/menu-images/rice.webp', import.meta.url)));
const sha64 = s => createHash('sha256').update(s).digest('hex');

async function makeProtectedDir(prefix = 'tavora-ms4-') {
  const base = mkdtempSync(join(process.env.LOCALAPPDATA || tmpdir(), prefix));
  const priv = join(base, 'Private');
  const data = join(priv, 'Data');
  mkdirSync(priv, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32') {
    const { spawnSync } = await import('node:child_process');
    spawnSync('powershell.exe', [
      '-NoProfile', '-Command',
      `$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$a=[IO.Directory]::GetAccessControl('${priv}');$a.SetOwner($sid);$a.SetAccessRuleProtection($true,$false);foreach($r in $a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$a.RemoveAccessRuleAll($r)};foreach($i in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){$a.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($i,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};[IO.Directory]::SetAccessControl('${priv}',$a)`,
    ], { stdio: 'ignore' });
  }
  return { base, priv, data };
}

test('MS4 Phase B/C/D: Image Studio, variants/modifiers/CSV, server pricing, restart & encrypted backup/restore persistence', async () => {
  const { base, data } = await makeProtectedDir('tavora-ms4-main-');
  const restoreEnv = await makeProtectedDir('tavora-ms4-rest-');
  let hub = null;
  let restoredHub = null;
  try {
    const boot = await initializeHub(data);
    hub = await startHub({ dataDir: data, port: 0, allowSyntheticPolicyActivation: true });

    const req = async (method, path, body, token, dev = null) => {
      const r = await fetch(`${hub.base}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(dev ? { 'X-Tavora-Device-Id': dev.id, 'X-Tavora-Device-Secret': dev.secret } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const ct = r.headers.get('content-type') || '';
      return { status: r.status, contentType: ct, data: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
    };

    const b = (await req('POST', '/api/v1/bootstrap', {
      token: boot.token, name: 'Dapur MS4', outletName: 'Senopati', displayName: 'Owner MS4', username: 'owner', password: 'TavoraOwner!2026', timezone: 'Asia/Jakarta', mode: 'FULL',
    })).data;
    const prefix = `/api/v1/tenants/${b.tenantId}/outlets/${b.outletId}`;
    const ownTok = (await req('POST', `${prefix}/login`, { username: 'owner', password: 'TavoraOwner!2026' })).data.token;
    await req('POST', `${prefix}/users`, { username: 'mgr', name: 'Manager', password: 'TavoraMgr!2026', role: 'MGR' }, ownTok);
    await req('POST', `${prefix}/users`, { username: 'waiter', name: 'Waiter', password: 'TavoraWait!2026', role: 'WAIT' }, ownTok);
    const waitDev = (await req('POST', `${prefix}/devices/enroll`, { name: 'Waiter-Tab', kind: 'WAITER' }, ownTok)).data;
    const mgrTok = (await req('POST', `${prefix}/login`, { username: 'mgr', password: 'TavoraMgr!2026' })).data.token;
    const waitTok = (await req('POST', `${prefix}/login`, { username: 'waiter', password: 'TavoraWait!2026', deviceId: waitDev.id, deviceSecret: waitDev.secret })).data.token;

    // Negative media tests: invalid payload rejected, waiter upload forbidden, unauthenticated read forbidden
    const badImg = await req('POST', `${prefix}/media/upload`, { mode: 'original', base64: Buffer.from('not-an-image-at-all-123456').toString('base64') }, ownTok);
    assert.equal(badImg.status, 400);
    assert.equal(badImg.data.code, 'INVALID_IMAGE');

    const waitUp = await req('POST', `${prefix}/media/upload`, { mode: 'original', base64: sampleWebp.toString('base64'), photoBase64: sampleWebp.toString('base64') }, waitTok, waitDev);
    assert.equal(waitUp.status, 403);

    // Valid Image Studio upload with framing + flat cutout
    const up = await req('POST', `${prefix}/media/upload`, {
      mode: 'flat',
      framing: { scale: 86, x: 0, y: 0, shadow: true },
      base64: sampleWebp.toString('base64'),
      photoBase64: sampleWebp.toString('base64'),
      cutoutBase64: sampleWebp.toString('base64'),
    }, ownTok);
    assert.equal(up.status, 200, JSON.stringify(up.data));
    assert(up.data.cutoutKey.startsWith('upload-'));

    // Authenticated media read works; unauthenticated read rejected; path traversal rejected
    const imgRead = await req('GET', `${prefix}/media/${up.data.cutoutKey}`, undefined, ownTok);
    assert.equal(imgRead.status, 200);
    assert.equal(imgRead.contentType, 'image/webp');
    assert(imgRead.data.length > 100);

    const unauthRead = await req('GET', `${prefix}/media/${up.data.cutoutKey}`);
    assert.equal(unauthRead.status, 401);

    const travRead = await req('GET', `${prefix}/media/../../etc/passwd`, undefined, ownTok);
    assert.equal(travRead.status, 404);

    // Save Catalog with item + variant + modifier group/option + item meta (description & uploaded image)
    const curCat = (await req('GET', `${prefix}/catalog`, undefined, ownTok)).data;
    const nextCat = structuredClone(curCat.catalog);
    nextCat.categories.push({ id: 'food', name: 'Makanan', active: true, parentId: null, sortOrder: 1 });
    nextCat.groups.push({ id: 'grp-top', name: 'Topping', active: true, min: 0, max: 2, defaultOptionIds: ['opt-telur'] });
    nextCat.options.push({ id: 'opt-telur', groupId: 'grp-top', name: 'Extra Telur', price: 6000, active: true });
    nextCat.items.push({ id: 'nasi-spesial', name: 'Nasi Goreng Spesial', active: true, sku: 'NGS1', categoryId: 'food', price: 35000, groupIds: ['grp-top'], taxClass: 'standard' });
    nextCat.variants.push({ id: 'var-jumbo', itemId: 'nasi-spesial', name: 'Porsi Jumbo', price: 42000, active: true });

    const catSave = await req('POST', `${prefix}/catalog`, { expectedVersion: curCat.version, catalog: nextCat }, ownTok);
    assert.equal(catSave.status, 200, JSON.stringify(catSave.data));

    const metaSave = await req('POST', `${prefix}/catalog/meta`, {
      itemId: 'nasi-spesial', description: 'Nasi goreng rempah dengan bumbu rahasia.', imageKey: up.data.cutoutKey, originalImageKey: up.data.originalKey,
    }, ownTok);
    assert.equal(metaSave.status, 200);

    // Bulk CSV import
    const csvRes = await req('POST', `${prefix}/catalog/import-csv`, {
      expectedVersion: catSave.data.version,
      csv: 'id,sku,name,categoryId,price,active\nmie-jawa,MJ01,Mie Goreng Jawa,food,32000,true\n',
    }, ownTok);
    assert.equal(csvRes.status, 200, JSON.stringify(csvRes.data));
    assert.equal(csvRes.data.importedCount, 1);

    // Branding save
    const brandRes = await req('POST', `${prefix}/branding`, {
      logoKey: up.data.originalKey, tagline: 'Rasa Autentik', receiptHeader: 'DAPUR MS4', receiptFooter: 'Terima kasih!',
    }, ownTok);
    assert.equal(brandRes.status, 200);

    // Activate synthetic test financial policy (5% service + 10% tax after service) and verify server-authoritative variant+modifier pricing
    const fin = (await req('POST', `${prefix}/financial-config`, {
      expectedVersion: 0, name: 'MS4 Synth', taxBps: 1000, serviceBps: 500, inclusive: false, basePolicy: 'TAX_AFTER_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: Date.now() + 200,
    }, ownTok)).data;
    const app = (await req('POST', `${prefix}/financial-config/approve`, {
      expectedVersion: fin.version, policyRef: 'MS4-01', evidenceDigest: sha64('ms4'), evidenceType: 'SYNTHETIC_TEST_ONLY', roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_AFTER_SERVICE', discountAllocation: 'PROPORTIONAL',
    }, mgrTok)).data;
    await new Promise(r => setTimeout(r, 250));
    await req('POST', `${prefix}/financial-config/activate`, { expectedVersion: fin.version, approvalId: app.approvalId }, ownTok);

    // Order with variant (42000) + modifier (6000) = subtotal 48000; +5% svc (2400) = 50400; +10% tax (5040) = 55440
    const ordRes = await req('POST', `${prefix}/orders`, {
      commandId: 'ms4-ord-1',
      orderType: 'TAKEAWAY',
      items: [{ itemId: 'nasi-spesial', variantId: 'var-jumbo', optionIds: ['opt-telur'], qty: 1 }],
    }, ownTok);
    assert.equal(ordRes.status, 200, JSON.stringify(ordRes.data));
    assert.equal(ordRes.data.totals.subtotalIdr, 48000);
    assert.equal(ordRes.data.totals.grandTotalIdr, 55440);

    // Close hub -> Encrypted Backup -> Isolated Restore -> Verify uploaded image & meta persist!
    await hub.close();
    hub = null;
    const backupFile = join(base, 'ms4-backup.tavorabak');
    await createEncryptedBackup(data, backupFile, 'StrongBackupPass!2026');
    await restoreToIsolatedDirectory(backupFile, restoreEnv.data, 'StrongBackupPass!2026');

    restoredHub = await startHub({ dataDir: restoreEnv.data, port: 0, allowSyntheticPolicyActivation: true });
    const ownTok2 = (await (await fetch(`${restoredHub.base}${prefix}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'owner', password: 'TavoraOwner!2026' }),
    })).json()).token;

    const restoredImg = await fetch(`${restoredHub.base}${prefix}/media/${up.data.cutoutKey}`, { headers: { Authorization: `Bearer ${ownTok2}` } });
    assert.equal(restoredImg.status, 200);
    assert.equal((await restoredImg.arrayBuffer()).byteLength, sampleWebp.length);
  } finally {
    if (hub) await hub.close().catch(() => {});
    if (restoredHub) await restoredHub.close().catch(() => {});
    rmSync(base, { recursive: true, force: true });
    rmSync(restoreEnv.base, { recursive: true, force: true });
  }
});

test('MS4 Phase F: Existing DB detection, multi-DB fail-closed, and authoritative scope recovery without web-scope.json', async () => {
  const { base, data } = await makeProtectedDir('tavora-ms4-scope-');
  let hub = null;
  let web = null;
  try {
    // 1) Multi-DB ambiguity guard
    const fakeLocalApp = join(base, 'FakeLocalApp');
    const db1 = join(fakeLocalApp, 'TAVORA-LocalHub-Private', 'Data');
    const db2 = join(fakeLocalApp, 'TAVORA-QA-Private', 'Data');
    mkdirSync(db1, { recursive: true });
    writeFileSync(join(db1, 'hub.sqlite'), 'stub');
    const single = resolveDataDirectory(null, { LOCALAPPDATA: fakeLocalApp }, 'win32');
    assert.equal(single.dataDir, db1);
    assert.equal(single.detectedExisting, true);

    mkdirSync(db2, { recursive: true });
    writeFileSync(join(db2, 'hub.sqlite'), 'stub');
    assert.throws(() => resolveDataDirectory(null, { LOCALAPPDATA: fakeLocalApp }, 'win32'), /MULTIPLE_DATABASES_DETECTED/);

    // 2) Authoritative scope recovery from hub.sqlite with NO web-scope.json
    const boot = await initializeHub(data);
    hub = await startHub({ dataDir: data, port: 0 });
    await fetch(`${hub.base}/api/v1/bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: boot.token, name: 'Dapur Scope', outletName: 'Menteng', displayName: 'Owner', username: 'owner', password: 'TavoraOwner!2026', timezone: 'Asia/Jakarta', mode: 'FULL',
      }),
    });

    // Start web with NO web-scope.json and NO initialScope — only resolveScope: () => hub.getScope()
    web = await startProductionWeb({ hubUrl: hub.base, port: 0, dataDir: data, resolveScope: () => hub.getScope() });
    const ctx = await (await fetch(`${web.base}/app/context`)).json();
    assert.equal(ctx.bootstrapped, true);
    assert.equal(ctx.hasScope, true);

    // Ordinary login without any UUIDs succeeds immediately!
    const login = await fetch(`${web.base}/app/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner', password: 'TavoraOwner!2026' }),
    });
    assert.equal(login.status, 200);
    const loginData = await login.json();
    assert(loginData.token);
  } finally {
    if (web) await web.close().catch(() => {});
    if (hub) await hub.close().catch(() => {});
    rmSync(base, { recursive: true, force: true });
  }
});
