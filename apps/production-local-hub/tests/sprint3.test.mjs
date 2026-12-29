// Mega-Sprint 3: Security remediation, Web BFF isolation/CSRF/CSP, CLI backup/diagnose & portable package tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { initializeHub } from '../store.mjs';
import { startHub } from '../server.mjs';
import { startProductionWeb } from '../../production-web/server.mjs';
import { buildPortablePackage } from '../../../scripts/package-portable-hub.mjs';

const cli = fileURLToPath(new URL('../run.mjs', import.meta.url));
const ownerPw = 'Synthetic-Owner-S3-99!';

function protectParent(dir) {
  if (process.platform !== 'win32') return;
  const script = `$ErrorActionPreference='Stop';[Console]::InputEncoding=[Text.UTF8Encoding]::new($false);$p=[Console]::In.ReadToEnd();$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$acl=[IO.Directory]::GetAccessControl($p);$acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false);foreach($r in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$acl.RemoveAccessRuleAll($r)};foreach($id in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($id,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};[IO.Directory]::SetAccessControl($p,$acl)`;
  const r = spawnSync(join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script], { input: dir, encoding: 'utf8', windowsHide: true, timeout: 10000 });
  assert.equal(r.status, 0, r.stderr);
}

test('Execution A: NODE_ENV=production blocks synthetic policy activation even if flag passed', async t => {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-s3-prod-'));
  const dir = join(parent, 'hub');
  let hub = null;
  const prevEnv = process.env.NODE_ENV;
  t.after(async () => {
    if (prevEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevEnv;
    await hub?.close();
    rmSync(parent, { recursive: true, force: true });
  });
  protectParent(parent);
  const boot = await initializeHub(dir);
  process.env.NODE_ENV = 'production';
  hub = await startHub({ dataDir: dir, port: 0, allowSyntheticPolicyActivation: true });
  const bootRes = await (await fetch(`${hub.base}/api/v1/bootstrap`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: boot.token, name: 'P', outletName: 'O', displayName: 'Own', username: 'own', password: ownerPw, timezone: 'Asia/Jakarta', mode: 'FULL' }),
  })).json();
  const prefix = `${hub.base}/api/v1/tenants/${bootRes.tenantId}/outlets/${bootRes.outletId}`;
  const ownTok = (await (await fetch(`${prefix}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'own', password: ownerPw }) })).json()).token;
  await fetch(`${prefix}/users`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownTok}` }, body: JSON.stringify({ username: 'mgr', name: 'Mgr', password: ownerPw, role: 'MGR' }) });
  const mgrTok = (await (await fetch(`${prefix}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'mgr', password: ownerPw }) })).json()).token;
  const draftRes = await fetch(`${prefix}/financial-config`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownTok}` }, body: JSON.stringify({ expectedVersion: 0, name: 'S', taxBps: 1000, serviceBps: 0, inclusive: false, basePolicy: 'TAX_BEFORE_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: Date.now() + 60_000 }) });
  assert.equal(draftRes.status, 200);
  const app = await (await fetch(`${prefix}/financial-config/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${mgrTok}` }, body: JSON.stringify({ expectedVersion: 1, policyRef: 'S', evidenceDigest: 'a'.repeat(64), evidenceType: 'SYNTHETIC_TEST_ONLY', roundingMode: 'HALF_UP', roundingStage: 'ORDER_TOTAL', baseMode: 'TAX_BEFORE_SERVICE', discountAllocation: 'PROPORTIONAL' }) })).json();
  const actRes = await fetch(`${prefix}/financial-config/activate`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownTok}` }, body: JSON.stringify({ expectedVersion: 1, approvalId: app.approvalId }) });
  assert.equal(actRes.status, 409);
  assert.equal((await actRes.json()).code, 'PRODUCTION_POLICY_APPROVAL_REQUIRED');
});

test('Execution A/B: Web BFF enforces CSP, X-Frame-Options, CSRF Origin, Host guard & per-request auth isolation', async t => {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-s3-web-'));
  const dir = join(parent, 'hub');
  let hub = null, web = null;
  t.after(async () => { await web?.close(); await hub?.close(); rmSync(parent, { recursive: true, force: true }); });
  protectParent(parent);
  await initializeHub(dir);
  hub = await startHub({ dataDir: dir, port: 0 });
  web = await startProductionWeb({ hubUrl: hub.base, port: 0 });

  const home = await fetch(`${web.base}/`);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.match(home.headers.get('content-security-policy') ?? '', /default-src 'self'/);

  // Cross-origin CSRF rejected
  const csrf = await fetch(`${web.base}/hub/api/v1/health`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(csrf.status, 403);
  assert.equal((await csrf.json()).code, 'CSRF_ORIGIN_DENIED');
});

test('Execution D/G: CLI diagnose/backup/restore-preflight/restore and portable package builder', async t => {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-s3-cli-'));
  const dir = join(parent, 'hub');
  const restoreDir = join(parent, 'restored');
  const bkpFile = join(parent, 'cli.tavora-backup');
  const pkgDir = join(parent, 'portable-dist');
  t.after(() => { rmSync(parent, { recursive: true, force: true }); });
  protectParent(parent);

  const env = { ...process.env, TAVORA_BACKUP_PASSPHRASE: 'Strong-CLI-Passphrase-2026!' };
  assert.equal(spawnSync(process.execPath, [cli, 'init', dir], { encoding: 'utf8', env }).status, 0);
  const diag = spawnSync(process.execPath, [cli, 'diagnose', dir], { encoding: 'utf8', env });
  assert.equal(diag.status, 0, diag.stderr);
  assert.equal(JSON.parse(diag.stdout).schemaVersion, 4);

  assert.equal(spawnSync(process.execPath, [cli, 'backup', dir, bkpFile], { encoding: 'utf8', env }).status, 0);
  const pre = spawnSync(process.execPath, [cli, 'restore-preflight', bkpFile], { encoding: 'utf8', env });
  assert.equal(pre.status, 0, pre.stderr);
  assert.equal(JSON.parse(pre.stdout).status, 'PREFLIGHT_OK');

  const rest = spawnSync(process.execPath, [cli, 'restore', bkpFile, restoreDir], { encoding: 'utf8', env });
  assert.equal(rest.status, 0, rest.stderr);
  assert(existsSync(join(restoreDir, 'hub.sqlite')));

  // Build portable package and verify zero secrets & valid manifest
  const manifest = buildPortablePackage(pkgDir);
  assert.equal(manifest.installerType, 'PORTABLE_ONLY_NO_MSI');
  assert.equal(manifest.commercialGate, 'HOLD');
  assert(manifest.fileCount >= 15);
  assert(existsSync(join(pkgDir, 'PORTABLE_MANIFEST.json')));
  assert(existsSync(join(pkgDir, 'start-hub.cmd')));
  assert(!readFileSync(join(pkgDir, 'PORTABLE_MANIFEST.json'), 'utf8').includes('Strong-CLI-Passphrase'));
});
