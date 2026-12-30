import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, mkdirSync, chmodSync, readFileSync, writeFileSync, existsSync, rmSync, symlinkSync, linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { request } from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { initializeHub, rotateBootstrap, readHubScope, bootstrapTtl } from '../store.mjs';
import { startHub } from '../server.mjs';
import { validateWindowsAcl, claimNewWindowsPaths } from '../windows-acl.mjs';
import { digest } from '../../../rc114/app/packages/auth-core/index.js';

const pw = 'Synthetic-Only-Owner-93!';
const staffPassword = 'Synthetic-Only-Staff-93!';
const randomToken = () => randomBytes(32).toString('hex');
const bootBody = token => ({ token, name: 'Fixture restaurant', outletName: 'Fixture outlet', displayName: 'Fixture owner', username: 'owner-test', password: pw, timezone: 'Asia/Makassar', mode: 'FULL' });
const path = scope => `/api/v1/tenants/${scope.tenantId}/outlets/${scope.outletId}`;
const auth = token => ({ Authorization: `Bearer ${token}` });
const proof = device => ({ 'X-Tavora-Device-Id': device.id, 'X-Tavora-Device-Secret': device.secret });

const claimSidecarsFor = dir => {
  const names = ['hub.sqlite', 'hub.sqlite-wal', 'hub.sqlite-shm', 'hub.sqlite-journal'];
  claimNewWindowsPaths(names.map(n => join(dir, n)).filter(p => existsSync(p)));
};
function openFixtureDb(dir, opts) {
  const path = join(dir, 'hub.sqlite');
  const db = opts ? new DatabaseSync(path, opts) : new DatabaseSync(path);
  const origClose = db.close.bind(db);
  db.close = () => { try { origClose(); } finally { claimSidecarsFor(dir); } };
  return db;
}

function protectFixtureParent(path) {
  if (process.platform !== 'win32') return;
  const script = `
$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
$path=[Console]::In.ReadToEnd()
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
$acl=[IO.Directory]::GetAccessControl($path)
$acl.SetOwner($sid)
$acl.SetAccessRuleProtection($true,$false)
foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){$acl.RemoveAccessRuleAll($rule)}
foreach($identity in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){
 $rule=[Security.AccessControl.FileSystemAccessRule]::new($identity,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
 $acl.AddAccessRule($rule)
}
[IO.Directory]::SetAccessControl($path,$acl)`;
  const result=spawnSync(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',script],{input:path,encoding:'utf8',windowsHide:true,timeout:10000});
  assert.equal(result.status,0,result.stderr);
}
async function fixture(t, { start = true } = {}) {
  const parent = mkdtempSync(join(tmpdir(), 'tavora-production-hub-'));
  const dir = join(parent, 'hub');
  let time = 1_800_000_000_000, hub = null;
  const now = () => time;
  t.after(async () => { await hub?.close(); rmSync(parent, { recursive: true, force: true }); });
  protectFixtureParent(parent);
  const boot = await initializeHub(dir, { now });
  const f = {
    parent, dir, boot, now,
    advance: amount => { time += amount; },
    get base() { return hub.base; },
    async start() { hub = await startHub({ dataDir: dir, port: 0, now }); },
    async stop() { await hub?.close(); hub = null; },
    async call(route, { method = 'GET', body, headers = {}, raw } = {}) {
      const res = await fetch(hub.base + route, { method, headers: { ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
      const data = await res.json();
      assert.equal(res.headers.get('cache-control'), 'no-store');
      return { status: res.status, data };
    },
    post(route, body, headers) { return this.call(route, { method: 'POST', body, headers }); },
    async bootstrap(token = boot.token, overrides = {}) {
      const r = await this.post('/api/v1/bootstrap', { ...bootBody(token), ...overrides });
      assert.equal(r.status, 201, JSON.stringify(r.data));
      this.scope = r.data;
      return r.data;
    },
    async login(username = 'owner-test', password = pw, device, scope = this.scope) {
      return this.post(path(scope) + '/login', { username, password, ...(device ? { deviceId: device.id, deviceSecret: device.secret } : {}) });
    },
    async owner() {
      const r = await this.login();
      assert.equal(r.status, 200, JSON.stringify(r.data));
      return r.data.token;
    },
    async enroll(token, name = 'Terminal 1', kind = 'TERMINAL') {
      const r = await this.post(path(this.scope) + '/devices/enroll', { name, kind }, auth(token));
      assert.equal(r.status, 201, JSON.stringify(r.data));
      return r.data;
    },
    async staff(token, role = 'CASH') {
      const r = await this.post(path(this.scope) + '/users', { username: 'staff-test', name: 'Fixture staff', password: staffPassword, role }, auth(token));
      assert.equal(r.status, 201, JSON.stringify(r.data));
      return r.data;
    },
    db() { return openFixtureDb(dir, { readOnly: true }); },
  };
  if (start) await f.start();
  return f;
}

function denied(result, status, code) { assert.equal(result.status, status, JSON.stringify(result.data)); if (code) assert.equal(result.data.code, code); }

test('fresh data contains only identity schema and hashed, expiring bootstrap token; no demo identity or operational routes', async t => {
  const f = await fixture(t, { start: false });
  const db = f.db();
  try {
    assert.match(f.boot.token, /^[a-f0-9]{64}$/);
    assert.equal(f.boot.expiresAt, f.now() + bootstrapTtl);
    const r = db.prepare('SELECT * FROM hub_profile').get();
    assert.equal(r.bootstrap_hash, digest(f.boot.token));
    assert.equal(r.tenant_id, null);
    for (const name of ['tenants','outlets','auth_users','devices','auth_sessions']) assert.equal(db.prepare(`SELECT count(*) n FROM ${name}`).get().n, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'lab_%' OR name LIKE 'saas_%' OR name LIKE 'pos_%'").get().n, 0);
    assert(!JSON.stringify(r).includes(f.boot.token));
  } finally { db.close(); }
  await assert.rejects(initializeHub(f.dir, { now: f.now }), /REQUIRES_EMPTY_DIRECTORY/);
  await f.start();
  assert.deepEqual((await f.call('/api/v1/health')).data, { service: 'tavora-production-local-hub', identityReady: false, operationalReady: false, transport: 'LOOPBACK_ONLY' });
  denied(await f.call('/api/v1/ready'), 503);
  denied(await f.post('/orders', {}, auth('demo-hub-only')), 404, 'NOT_FOUND');
  denied(await f.post('/api/v1/operator/provision', {}, auth('demo-hub-only')), 404);
  denied(await f.call('/beta'), 404);
  denied(await f.login('owner', 'LabPassword!123', undefined, { tenantId: randomUUID(), outletId: randomUUID() }), 403, 'SCOPE_DENIED');
});

test('invalid or expired bootstrap denied; explicit cold rotation invalidates original token', async t => {
  const f = await fixture(t);
  denied(await f.post('/api/v1/bootstrap', bootBody(randomToken())), 403, 'BOOTSTRAP_DENIED');
  denied(await f.post('/api/v1/bootstrap', { ...bootBody(f.boot.token), password: 'short' }), 400, 'INVALID_PASSWORD');
  denied(await f.post('/api/v1/bootstrap', { ...bootBody(f.boot.token), password: ' '.repeat(16) }), 400, 'INVALID_PASSWORD');
  f.advance(bootstrapTtl);
  denied(await f.post('/api/v1/bootstrap', bootBody(f.boot.token)), 403, 'BOOTSTRAP_DENIED');
  await assert.rejects(rotateBootstrap(f.dir, { now: f.now }), /HUB_ALREADY_RUNNING/);
  await f.stop();
  const replaced = await rotateBootstrap(f.dir, { now: f.now });
  assert.notEqual(replaced.token, f.boot.token);
  await f.start();
  denied(await f.post('/api/v1/bootstrap', bootBody(f.boot.token)), 403, 'BOOTSTRAP_DENIED');
  await f.bootstrap(replaced.token);
  denied(await f.post('/api/v1/bootstrap', bootBody(replaced.token)), 403, 'BOOTSTRAP_DENIED');
  assert.equal((await f.call('/api/v1/ready')).data.operationalReady, false);
  await f.stop();
  await assert.rejects(rotateBootstrap(f.dir, { now: f.now }), /HUB_ALREADY_BOOTSTRAPPED/);
});

test('two concurrent bootstrap requests consume token exactly once and leave one owner/outlet', async t => {
  const f = await fixture(t);
  const results = await Promise.all([f.post('/api/v1/bootstrap', bootBody(f.boot.token)), f.post('/api/v1/bootstrap', bootBody(f.boot.token))]);
  assert.deepEqual(results.map(x => x.status).sort(), [201,403]);
  const successful = results.find(x => x.status === 201).data;
  await f.stop();
  const db = f.db();
  try {
    const r = db.prepare('SELECT * FROM hub_profile').get();
    assert.equal(r.bootstrap_hash, null); assert.equal(r.tenant_id, successful.tenantId); assert.equal(r.outlet_id, successful.outletId);
    assert.equal(db.prepare('SELECT count(*) n FROM auth_users').get().n, 1);
    assert.equal(db.prepare('SELECT count(*) n FROM tenants').get().n, 1);
    assert.deepEqual({ ...db.prepare('SELECT timezone,stock_policy FROM outlets').get() }, { timezone: 'Asia/Makassar', stock_policy: 'UNCONFIGURED' });
    assert.equal(db.prepare("SELECT count(*) n FROM hub_security_audit WHERE event='BOOTSTRAP_COMPLETED'").get().n, 1);
  } finally { db.close(); }
});

test('bootstrap transaction rollback preserves token and does not leave half-created identities', async t => {
  const f = await fixture(t, { start: false });
  const inject = openFixtureDb(f.dir);
  inject.exec("CREATE TRIGGER fixture_failure BEFORE UPDATE ON hub_profile BEGIN SELECT RAISE(ABORT,'FIXTURE_FAILURE'); END"); inject.close();
  await f.start();
  denied(await f.post('/api/v1/bootstrap', bootBody(f.boot.token)), 503, 'HUB_UNAVAILABLE');
  await f.stop();
  const db = openFixtureDb(f.dir);
  try {
    assert.equal(db.prepare('SELECT count(*) n FROM tenants').get().n, 0);
    assert.equal(db.prepare('SELECT bootstrap_hash FROM hub_profile').get().bootstrap_hash, digest(f.boot.token));
    db.exec('DROP TRIGGER fixture_failure');
  } finally { db.close(); }
  await f.start(); await f.bootstrap();
});

test('login, owner session and logout; unknown users and cross-tenant/outlet routes denied', async t => {
  const f = await fixture(t); const scope = await f.bootstrap(); const route = path(scope);
  denied(await f.login('unknown', pw), 401, 'INVALID_CREDENTIALS');
  denied(await f.login('owner', 'LabPassword!123'), 401, 'INVALID_CREDENTIALS');
  denied(await f.login('owner-test', 'wrong-password'), 401, 'INVALID_CREDENTIALS');
  const token = await f.owner();
  const identity = await f.call(route + '/me', { headers: auth(token) });
  assert.equal(identity.status, 200); assert.equal(identity.data.role, 'OWN');
  assert.equal(identity.data.deviceId, null); assert.equal(identity.data.outletId, scope.outletId);
  assert(!identity.data.capabilities.includes('pos'));
  denied(await f.call(path({ ...scope, tenantId: randomUUID() }) + '/me', { headers: auth(token) }), 403, 'SCOPE_DENIED');
  denied(await f.call(path({ ...scope, outletId: randomUUID() }) + '/me', { headers: auth(token) }), 403, 'SCOPE_DENIED');
  denied(await f.call(route + '/me', { headers: auth(randomToken()) }), 401, 'UNAUTHENTICATED');
  denied(await f.call(route + '/me', { headers: auth('demo-hub-only') }), 401, 'UNAUTHENTICATED');
  denied(await f.post(route + '/shared/settle', {}, auth(token)), 404, 'NOT_FOUND');
  denied(await f.call(route + '/devices'), 401, 'UNAUTHENTICATED');
  denied(await f.post(route + '/devices/enroll', { name: 'Unauthorized', kind: 'TERMINAL' }), 401);
  denied(await f.post(route + '/devices/enroll', { name: 'Invalid', kind: 'TERMINAL', actorId: randomUUID() }, auth(token)), 400, 'INVALID_FIELDS');
  assert.equal((await f.post(route + '/logout', {}, auth(token))).status, 200);
  denied(await f.call(route + '/me', { headers: auth(token) }), 401, 'UNAUTHENTICATED');
});

test('device enrollment and proof binding, least privilege, device and outlet access revocation', async t => {
  const f = await fixture(t); const scope = await f.bootstrap(); const route = path(scope); const owner = await f.owner();
  const staff = await f.staff(owner); const a = await f.enroll(owner, 'Terminal A'); const b = await f.enroll(owner, 'Terminal B');
  assert.notEqual(a.secret, b.secret); assert.match(a.secret, /^[a-f0-9]{64}$/);
  const list = await f.call(route + '/devices', { headers: auth(owner) });
  assert.equal(list.status, 200); assert.equal(list.data.length, 2); assert(!JSON.stringify(list.data).includes(a.secret));
  denied(await f.login('staff-test', staffPassword), 401, 'INVALID_CREDENTIALS');
  denied(await f.login('staff-test', staffPassword, { ...a, secret: randomToken() }), 401, 'INVALID_CREDENTIALS');
  denied(await f.login('staff-test', staffPassword, a, { ...scope, outletId: randomUUID() }), 403, 'SCOPE_DENIED');
  const sessionA = await f.login('staff-test', staffPassword, a); const sessionB = await f.login('staff-test', staffPassword, b);
  assert.equal(sessionA.status, 200); assert.equal(sessionB.status, 200);
  const tokenA = sessionA.data.token, tokenB = sessionB.data.token;
  denied(await f.call(route + '/me', { headers: auth(tokenA) }), 401, 'DEVICE_PROOF_REQUIRED');
  denied(await f.call(route + '/me', { headers: { ...auth(tokenA), ...proof(b) } }), 401, 'DEVICE_PROOF_REQUIRED');
  denied(await f.call(route + '/me', { headers: { ...auth(tokenA), ...proof({ ...a, secret: randomToken() }) } }), 401, 'DEVICE_PROOF_REQUIRED');
  denied(await f.call(route + '/me', { headers: { ...auth(owner), ...proof(a) } }), 403, 'DEVICE_SCOPE_DENIED');
  const headersA = { ...auth(tokenA), ...proof(a) };
  const me = await f.call(route + '/me', { headers: headersA });
  assert.equal(me.status, 200); assert.equal(me.data.deviceId, a.id); assert.deepEqual(me.data.capabilities, ['pos']);
  denied(await f.call(route + '/devices', { headers: headersA }), 403, 'FORBIDDEN');
  denied(await f.call(route + '/audit', { headers: headersA }), 403, 'FORBIDDEN');
  denied(await f.post(route + '/users', { username: 'escalate', name: 'Escalation', password: pw, role: 'MGR' }, headersA), 403, 'FORBIDDEN');
  denied(await f.post(route + `/devices/${b.id}/revoke`, {}, headersA), 403, 'FORBIDDEN');
  assert.equal((await f.post(route + `/devices/${a.id}/revoke`, {}, auth(owner))).status, 200);
  denied(await f.call(route + '/me', { headers: headersA }), 401, 'UNAUTHENTICATED');
  denied(await f.login('staff-test', staffPassword, a), 401, 'INVALID_CREDENTIALS');
  assert.equal((await f.call(route + '/me', { headers: { ...auth(tokenB), ...proof(b) } })).status, 200);
  assert.equal((await f.post(route + `/users/${staff.id}/revoke-access`, {}, auth(owner))).status, 200);
  denied(await f.call(route + '/me', { headers: { ...auth(tokenB), ...proof(b) } }), 401, 'UNAUTHENTICATED');
  denied(await f.login('staff-test', staffPassword, b), 401, 'INVALID_CREDENTIALS');
});

test('manager cannot grant owner/manager or remove own access; device capability intersection removes management access', async t => {
  const f = await fixture(t); await f.bootstrap(); const route = path(f.scope); const owner = await f.owner();
  const manager = await f.staff(owner, 'MGR');
  const r = await f.login('staff-test', staffPassword); assert.equal(r.status, 200);
  const managerAuth = auth(r.data.token);
  for (const role of ['OWN', 'MGR']) denied(await f.post(route + '/users', { username: 'new-manager', name: 'New manager', password: pw, role }, managerAuth), 403, 'INVALID_ROLE');
  denied(await f.post(route + `/users/${manager.id}/revoke-access`, {}, managerAuth), 403, 'SELF_CHANGE');
  const device = await f.enroll(owner, 'Management terminal');
  const deviceOwner = await f.login('owner-test', pw, device); assert.equal(deviceOwner.status, 200);
  const headers = { ...auth(deviceOwner.data.token), ...proof(device) };
  denied(await f.post(route + '/devices/enroll', { name: 'Escalated', kind: 'TERMINAL' }, headers), 403, 'FORBIDDEN');
  assert(!deviceOwner.data.session.capabilities.includes('device.manage'));
});

test('session expiry exact boundary and restart revoke sessions while identity/device persist', async t => {
  const f = await fixture(t); await f.bootstrap(); const route = path(f.scope); const owner = await f.owner();
  const device = await f.enroll(owner); await f.staff(owner);
  const login = await f.login('staff-test', staffPassword, device); assert.equal(login.status, 200);
  const oldHeaders = { ...auth(login.data.token), ...proof(device) };
  const another = await f.owner();
  await f.stop(); await f.start();
  denied(await f.call(route + '/me', { headers: oldHeaders }), 401, 'UNAUTHENTICATED');
  denied(await f.call(route + '/me', { headers: auth(another) }), 401, 'UNAUTHENTICATED');
  const newOwner = await f.owner();
  const devices = await f.call(route + '/devices', { headers: auth(newOwner) }); assert.equal(devices.data[0].id, device.id);
  const recovered = await f.login('staff-test', staffPassword, device); assert.equal(recovered.status, 200);
  f.advance(recovered.data.session.expiresAt - f.now());
  denied(await f.call(route + '/me', { headers: { ...auth(recovered.data.token), ...proof(device) } }), 401, 'UNAUTHENTICATED');
});

test('account lockout survives restart and rejects correct credentials until lock expires', async t => {
  const f = await fixture(t); await f.bootstrap();
  for (let i=0; i<5; i++) denied(await f.login('owner-test', 'wrong'), 401, 'INVALID_CREDENTIALS');
  denied(await f.login(), 401, 'INVALID_CREDENTIALS');
  await f.stop(); await f.start();
  denied(await f.login(), 401, 'INVALID_CREDENTIALS');
  f.advance(15*60_000);
  assert.equal((await f.login()).status, 200);
});

test('clock rollback while running fails closed instead of extending sessions', async t => {
  const f = await fixture(t); await f.bootstrap(); const token = await f.owner();
  f.advance(1000);
  assert.equal((await f.call(path(f.scope) + '/me', { headers: auth(token) })).status, 200);
  f.advance(-1);
  denied(await f.call(path(f.scope) + '/me', { headers: auth(token) }), 503, 'HUB_UNAVAILABLE');
});

test('bootstrap/login rate limit applies also to unknown accounts without unbounded audit writes', async t => {
  const f = await fixture(t); await f.bootstrap();
  for (let i=0; i<11; i++) denied(await f.login('unknown', pw), 401, 'INVALID_CREDENTIALS');
  denied(await f.login(), 429, 'RATE_LIMITED');
  denied(await f.login(), 429, 'RATE_LIMITED');
  f.advance(60_000);
  assert.equal((await f.login()).status, 200);
  await f.stop(); const db = f.db();
  try { assert.equal(db.prepare("SELECT count(*) n FROM hub_security_audit WHERE event='RATE_LIMITED'").get().n, 1); }
  finally { db.close(); }
});

test('strict localhost host and browser/proxy boundaries, no plaintext LAN bind even before touching data', async t => {
  const f = await fixture(t);
  for (const host of ['0.0.0.0','::','::1','192.168.1.2','localhost']) await assert.rejects(startHub({ dataDir: join(f.parent, 'missing'), host }), /HUB_LAN_DISABLED/);
  await assert.rejects(startHub({ dataDir: join(f.parent, 'missing'), lan: true }), /HUB_LAN_DISABLED/);
  assert(!existsSync(join(f.parent, 'missing')));
  const repoPath=fileURLToPath(new URL('../never-create-data',import.meta.url));
  await assert.rejects(initializeHub(repoPath),/HUB_DATA_OUTSIDE_REPOSITORY_REQUIRED/);
  assert(!existsSync(repoPath));
  // Fetch normalizes Host; use the native HTTP client to exercise the actual hostile header.
  const hostileHost = await new Promise((resolve,reject) => {
    const req = request(f.base + '/api/v1/health', { headers: { Host: 'attacker.example' } }, res => {
      const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(Buffer.concat(chunks).toString())}));
    });
    req.on('error',reject);req.end();
  });
  denied(hostileHost, 403, 'HOST_DENIED');
  denied(await f.post('/api/v1/bootstrap', bootBody(f.boot.token), { Origin: 'https://attacker.example' }), 403, 'ORIGIN_DENIED');
  denied(await f.call('/api/v1/health', { headers: { 'Sec-Fetch-Site': 'same-origin' } }), 403, 'ORIGIN_DENIED');
  denied(await f.call('/api/v1/health', { headers: { 'X-Forwarded-For': '127.0.0.1' } }), 403, 'ORIGIN_DENIED');
  await f.bootstrap();
});

test('reject malformed JSON, invalid UTF-8, unexpected fields, and oversized requests without consuming token', async t => {
  const f = await fixture(t);
  denied(await f.call('/api/v1/bootstrap', { method:'POST', raw:'{' }), 400, 'INVALID_JSON');
  denied(await f.call('/api/v1/bootstrap', { method:'POST', raw:Buffer.from([0xc0,0xaf]) }), 400, 'INVALID_JSON');
  denied(await f.post('/api/v1/bootstrap', []), 400, 'INVALID_JSON');
  denied(await f.post('/api/v1/bootstrap', { ...bootBody(f.boot.token), tenantId:randomUUID() }), 400, 'INVALID_FIELDS');
  denied(await f.post('/api/v1/bootstrap', { ...bootBody(f.boot.token), timezone:'Other' }), 400, 'INVALID_TIMEZONE');
  denied(await f.call('/api/v1/bootstrap', { method:'POST',raw:'x',headers:{'Content-Type':'text/plain'} }), 415, 'JSON_REQUIRED');
  denied(await f.call('/api/v1/bootstrap', { method:'POST',raw:'x'.repeat(8193) }), 413, 'BODY_TOO_LARGE');
  // Node fetch uses chunked transfer for a ReadableStream; no Content-Length is available.
  const stream = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(4096)); c.enqueue(new Uint8Array(4097)); c.close(); } });
  const r = await fetch(f.base + '/api/v1/bootstrap', { method:'POST',headers:{'Content-Type':'application/json'},body:stream,duplex:'half' });
  denied({status:r.status,data:await r.json()},413,'BODY_TOO_LARGE');
  await f.bootstrap();
});

test('audit is scoped, append-only and contains no bootstrap, password, bearer or device secrets', async t => {
  const f = await fixture(t); const scope = await f.bootstrap(); const route=path(scope);
  denied(await f.login('unknown', pw), 401, 'INVALID_CREDENTIALS');
  const owner = await f.owner(); const device = await f.enroll(owner);
  denied(await f.call(route + '/devices', { headers: auth(randomToken()) }), 401, 'UNAUTHENTICATED');
  assert.equal((await f.post(route + `/devices/${device.id}/revoke`, {}, auth(owner))).status, 200);
  const r = await f.call(route + '/audit', { headers: auth(owner) }); assert.equal(r.status, 200);
  assert(r.data.identity.some(x => x.action === 'LOGIN')); assert(r.data.identity.some(x => x.action === 'DEVICE_ENROLLED'));
  assert(r.data.identity.some(x => x.action === 'DEVICE_REVOKED'));
  assert(r.data.security.some(x => x.event === 'BOOTSTRAP_COMPLETED')); assert(r.data.security.some(x => x.event === 'LOGIN_DENIED'));
  assert(r.data.security.some(x => x.event === 'AUTHORIZATION_DENIED')); assert(r.data.security.some(x => x.event === 'SESSIONS_REVOKED_ON_START'));
  assert.equal((await f.post(route + '/logout', {}, auth(owner))).status, 200);
  await f.stop(); const db = new DatabaseSync(join(f.dir, 'hub.sqlite'));
  try {
    const audit = JSON.stringify([db.prepare('SELECT * FROM auth_audit').all(), db.prepare('SELECT * FROM hub_security_audit').all()]);
    for (const secret of [f.boot.token,pw,owner,device.secret]) assert(!audit.includes(secret));
    assert(audit.includes('LOGOUT'));
    assert.throws(()=>db.exec('DELETE FROM hub_security_audit'), /AUDIT_IMMUTABLE/);
    assert.throws(()=>db.exec("UPDATE auth_audit SET action='changed'"), /AUDIT_IMMUTABLE/);
  } finally { db.close(); }
});

test('exclusive authority lock, stale lock preservation and refusal of foreign data directories', async t => {
  const f = await fixture(t);
  await assert.rejects(startHub({ dataDir:f.dir, port:0, now:f.now }), /HUB_ALREADY_RUNNING/);
  await f.stop();
  const lock = join(f.dir, 'HUB_RUNNING.lock'); writeFileSync(lock, 'stale evidence', { mode:0o600 }); claimNewWindowsPaths([lock]);
  await assert.rejects(startHub({ dataDir:f.dir, port:0, now:f.now }), /HUB_ALREADY_RUNNING/);
  assert.equal(readFileSync(lock,'utf8'), 'stale evidence'); rmSync(lock);
  const foreign = join(f.parent, 'foreign'); mkdirSync(foreign,{mode:0o700});
  const sentinel=join(foreign,'control.sqlite'); writeFileSync(sentinel,'foreign data',{mode:0o600}); claimNewWindowsPaths([foreign, sentinel]);
  await assert.rejects(initializeHub(foreign), /HUB_FOREIGN_DATA_DIRECTORY/);
  await assert.rejects(startHub({ dataDir:foreign,port:0 }), /HUB_FOREIGN_DATA_DIRECTORY/);
  assert.equal(readFileSync(sentinel,'utf8'),'foreign data'); assert(!existsSync(join(foreign,'hub.sqlite')));
});

test('redirected directory and hardlinked database rejected before writes', async t => {
  const f = await fixture(t,{start:false});
  const alias=join(f.parent,'alias'); symlinkSync(f.dir,alias,process.platform==='win32'?'junction':'dir');
  await assert.rejects(startHub({ dataDir:alias,port:0 }), /HUB_UNSAFE_DIRECTORY/);
  const link=join(f.parent,'other.sqlite'); linkSync(join(f.dir,'hub.sqlite'),link);
  try { await assert.rejects(startHub({ dataDir:f.dir,port:0 }), /HUB_UNSAFE_DATA_FILE/); }
  finally { rmSync(link); }
  assert(!existsSync(join(f.dir,'HUB_RUNNING.lock')));
});

test('CLI bootstrap token delivered only through explicit captured output; no default credential', async t => {
  const f = await fixture(t,{start:false}); const cli=fileURLToPath(new URL('../run.mjs',import.meta.url));
  const dir=join(f.parent,'cli-hub');
  const result=spawnSync(process.execPath,[cli,'init',dir],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr); const issued=JSON.parse(result.stdout); assert.match(issued.token,/^[a-f0-9]{64}$/);
  const db=openFixtureDb(dir,{readOnly:true});
  try { assert.equal(db.prepare('SELECT bootstrap_hash FROM hub_profile').get().bootstrap_hash,digest(issued.token)); }
  finally { db.close(); }
  const runtime=await startHub({dataDir:dir,port:0});
  try { const r=await fetch(runtime.base+'/api/v1/bootstrap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(bootBody(issued.token))});assert.equal(r.status,201); }
  finally { await runtime.close(); }
  const scopeResult=spawnSync(process.execPath,[cli,'scope',dir],{encoding:'utf8'});
  assert.equal(scopeResult.status,0,scopeResult.stderr);
  const scope=JSON.parse(scopeResult.stdout);assert.equal(scope.identityReady,true);assert(!scopeResult.stdout.includes(issued.token));
});

test('unsafe storage permissions fail before issuing a bootstrap token or opening an authority database', async t => {
  const f = await fixture(t, { start:false });
  const empty = join(f.parent,'insecure-empty'); mkdirSync(empty,{mode:0o700}); claimNewWindowsPaths([empty]);
  if(process.platform==='win32'){
    // An empty synthetic fixture deliberately has an additional untrusted read ACE.
    const script=`$ErrorActionPreference='Stop';[Console]::InputEncoding=[Text.UTF8Encoding]::new($false);$path=[Console]::In.ReadToEnd();$acl=[IO.Directory]::GetAccessControl($path);$rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new('S-1-1-0'),'ReadAndExecute','Allow');$acl.AddAccessRule($rule);[IO.Directory]::SetAccessControl($path,$acl)`;
    const result=spawnSync(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',script],{input:empty,encoding:'utf8',windowsHide:true,timeout:10000});
    assert.equal(result.status,0,result.stderr);
    await assert.rejects(initializeHub(empty), /HUB_PRIVATE_ACL_UNVERIFIED/);
  }else{
    chmodSync(empty,0o755);
    await assert.rejects(initializeHub(empty), /HUB_PRIVATE_DIRECTORY_REQUIRED/);
  }
  assert(!existsSync(join(empty,'hub.sqlite')));assert(!existsSync(join(empty,'HUB_RUNNING.lock')));
});

test('a foreign SQLite database renamed hub.sqlite is rejected without migration or byte changes', async t => {
  const f=await fixture(t,{start:false});const dir=join(f.parent,'foreign-profile');mkdirSync(dir,{mode:0o700});
  const file=join(dir,'hub.sqlite');writeFileSync(file,'',{mode:0o600});
  const db=new DatabaseSync(file);db.exec('CREATE TABLE fixture_data(id INTEGER); INSERT INTO fixture_data VALUES(42)');db.close();
  claimNewWindowsPaths([dir]); claimSidecarsFor(dir);
  const bytes=readFileSync(file);
  await assert.rejects(startHub({dataDir:dir,port:0}),/HUB_DATABASE_PROFILE_MISMATCH/);
  assert.deepEqual(readFileSync(file),bytes);assert(!existsSync(join(dir,'HUB_RUNNING.lock')));
});

test('global request limit bounds public health requests and resets at the exact window', async t => {
  const f=await fixture(t);
  for(let i=0;i<120;i++) assert.equal((await f.call('/api/v1/health')).status,200);
  denied(await f.call('/api/v1/health'),429,'RATE_LIMITED');
  denied(await f.call('/api/v1/health'),429,'RATE_LIMITED');
  f.advance(60_000);assert.equal((await f.call('/api/v1/health')).status,200);
});

test('cold local scope recovery after a lost bootstrap response returns IDs only, without reissuing credentials', async t => {
  const f=await fixture(t,{start:false});assert.deepEqual(readHubScope(f.dir),{identityReady:false});
  await f.start();
  const response=await f.post('/api/v1/bootstrap',bootBody(f.boot.token));assert.equal(response.status,201);
  denied(await f.post('/api/v1/bootstrap',bootBody(f.boot.token)),403,'BOOTSTRAP_DENIED');
  assert.throws(()=>readHubScope(f.dir),/HUB_ALREADY_RUNNING/);
  await f.stop();
  const scope=readHubScope(f.dir);assert.deepEqual(scope,{identityReady:true,tenantId:response.data.tenantId,outletId:response.data.outletId});
  f.scope=scope;await f.start();assert.equal((await f.login()).status,200);
});

test('ACL predicates reject mismatched owner, inherited parent, untrusted principals and non-fixed drives', () => {
  const user='S-1-5-21-123-456-789-1001';
  const entry={fixed:true,owner:user,protected:true,allow:[user,'S-1-5-18','S-1-5-32-544']};
  assert.doesNotThrow(()=>validateWindowsAcl(user,[entry,{...entry,protected:false}]));
  assert.throws(()=>validateWindowsAcl(user,[{...entry,owner:'S-1-5-32-544'}]),/ACL_UNVERIFIED_OWNER/);
  assert.throws(()=>validateWindowsAcl(user,[{...entry,protected:false}]),/ACL_UNVERIFIED_INHERITANCE/);
  assert.throws(()=>validateWindowsAcl(user,[{...entry,allow:[...entry.allow,'S-1-1-0']}]),/ACL_UNVERIFIED_PRINCIPAL/);
  assert.throws(()=>validateWindowsAcl(user,[{...entry,fixed:false}]),/ACL_UNVERIFIED_DRIVE/);
});
const menuFixture=()=>({
  categories:[{id:'food',name:'Food',active:true,parentId:null,sortOrder:2},{id:'drinks',name:'Drinks',active:true,parentId:null,sortOrder:1}],
  items:[{id:'rice',name:'Rice',active:true,sku:'RICE',categoryId:'food',price:35000,groupIds:['topping'],taxClass:'fixture-draft'}],
  variants:[{id:'large',name:'Large',active:true,itemId:'rice',price:42000}],
  groups:[{id:'topping',name:'Topping',active:true,min:1,max:1,defaultOptionIds:['egg']}],
  options:[{id:'egg',name:'Egg',active:true,groupId:'topping',price:5000}],
});
const outletFixture=()=>({expectedVersion:1,name:'Updated outlet',code:'MAIN2',timezone:'Asia/Makassar',mode:'FULL',address:'Synthetic address',businessHours:'Mon-Sun 09:00-18:00'});
const financialFixture=now=>({expectedVersion:0,name:'Draft only',taxBps:800,serviceBps:300,inclusive:false,basePolicy:'Pending owner and accountant review',roundingPolicy:'Pending review',effectiveAt:now+60_000});

test('outlet configuration is scope-bound, versioned and preserves unconfigured policy',async t=>{
  const f=await fixture(t);const s=await f.bootstrap();const route=path(s);const owner=await f.owner();
  const initial=await f.call(route+'/outlet',{headers:auth(owner)});assert.equal(initial.status,200);assert.equal(initial.data.version,1);assert.equal(initial.data.stockPolicy,'UNCONFIGURED');
  const draft=outletFixture();
  denied(await f.post(route+'/outlet',{...draft,timezone:'Invalid'},auth(owner)),400,'INVALID_OUTLET');
  const race=await Promise.all([f.post(route+'/outlet',draft,auth(owner)),f.post(route+'/outlet',{...draft,name:'Competing'},auth(owner))]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
  const saved=race.find(x=>x.status===200).data;assert.equal(saved.version,2);assert.equal(saved.currency,'IDR');assert.equal(saved.operationalReady,false);assert.equal(saved.stockPolicy,'UNCONFIGURED');
  const manager=await f.staff(owner,'MGR');const login=await f.login('staff-test',staffPassword);assert.equal(login.status,200);
  denied(await f.post(route+'/outlet',{...draft,expectedVersion:2,timezone:'Asia/Jakarta'},auth(login.data.token)),403,'FORBIDDEN');
  assert.equal((await f.post(route+'/outlet',{...draft,expectedVersion:2,name:'Manager update'},auth(login.data.token))).status,200);
  denied(await f.call(path({...s,outletId:randomUUID()})+'/outlet',{headers:auth(owner)}),403,'SCOPE_DENIED');
  const audit=await f.call(route+'/audit',{headers:auth(owner)});assert.equal(audit.data.identity.filter(x=>x.action==='OUTLET_CONFIG_UPDATED').length,2);assert(manager.id);
});

test('catalog snapshots validate references/defaults/integer prices, archive instead of delete, and quote authoritative prices',async t=>{
  const f=await fixture(t);await f.bootstrap();const route=path(f.scope);const owner=await f.owner();const headers=auth(owner);
  const initial=await f.call(route+'/catalog',{headers});assert.deepEqual(initial.data,{version:0,catalog:{categories:[],items:[],variants:[],groups:[],options:[]},publishedAt:null});
  let menu=menuFixture();menu.items[0].price=35000.5;denied(await f.post(route+'/catalog',{expectedVersion:0,catalog:menu},headers),400,'INVALID_NUMBER');
  menu=menuFixture();menu.categories[0].parentId='food';denied(await f.post(route+'/catalog',{expectedVersion:0,catalog:menu},headers),400,'CATEGORY_CYCLE');
  menu=menuFixture();menu.groups[0].defaultOptionIds=['not-found'];denied(await f.post(route+'/catalog',{expectedVersion:0,catalog:menu},headers),400,'INVALID_DEFAULT_OPTIONS');
  menu=menuFixture();menu.items[0].categoryId='missing';denied(await f.post(route+'/catalog',{expectedVersion:0,catalog:menu},headers),400,'INVALID_REFERENCE');
  menu=menuFixture();const first=await f.post(route+'/catalog',{expectedVersion:0,catalog:menu},headers);assert.equal(first.status,200);assert.equal(first.data.version,1);assert.deepEqual(first.data.catalog.categories.map(x=>x.id),['drinks','food']);assert(!Object.hasOwn(first.data.catalog,'tax'));
  denied(await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:2,optionIds:[],variantId:'large'},headers),400,'MODIFIER_LIMIT');
  denied(await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:2,optionIds:['egg'],price:1},headers),400,'INVALID_FIELDS');
  const q=await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:2,variantId:'large',optionIds:['egg']},headers);assert.equal(q.status,200);assert.equal(q.data.price,42000);assert.equal(q.data.modifier,5000);assert.equal(q.data.subtotalIdr,94000);assert.equal(q.data.operationalReady,false);
  const competing=menuFixture();competing.items[0].price=37000;const other=menuFixture();other.items[0].price=39000;
  const race=await Promise.all([f.post(route+'/catalog',{expectedVersion:1,catalog:competing},headers),f.post(route+'/catalog',{expectedVersion:1,catalog:other},headers)]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
  const current=race.find(x=>x.status===200).data.catalog;
  denied(await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:1,optionIds:['egg']},headers),409,'VERSION_CONFLICT');
  const historical=await f.call(route+'/catalog/versions/1',{headers});assert.equal(historical.status,200);assert.equal(historical.data.catalog.items[0].price,35000);
  const deleted=structuredClone(current);deleted.variants=[];denied(await f.post(route+'/catalog',{expectedVersion:2,catalog:deleted},headers),409,'ARCHIVE_REQUIRED');
  const archived=structuredClone(current);archived.variants[0].active=false;assert.equal((await f.post(route+'/catalog',{expectedVersion:2,catalog:archived},headers)).status,200);
  denied(await f.post(route+'/catalog/quote',{expectedVersion:3,itemId:'rice',qty:1,variantId:'large',optionIds:['egg']},headers),400,'INVALID_VARIANT');
  const huge=structuredClone(archived);huge.items[0].price=1e12;assert.equal((await f.post(route+'/catalog',{expectedVersion:3,catalog:huge},headers)).status,200);
  denied(await f.post(route+'/catalog/quote',{expectedVersion:4,itemId:'rice',qty:10000,optionIds:['egg']},headers),400,'INVALID_NUMBER');
});

test('catalog domain device proof, tenant scope, permissions and live revocation',async t=>{
  const f=await fixture(t);const s=await f.bootstrap();const route=path(s);const owner=await f.owner();
  assert.equal((await f.post(route+'/catalog',{expectedVersion:0,catalog:menuFixture()},auth(owner))).status,200);
  await f.staff(owner);const a=await f.enroll(owner,'A');const b=await f.enroll(owner,'B');const login=await f.login('staff-test',staffPassword,a);assert.equal(login.status,200);
  const headers={...auth(login.data.token),...proof(a)};
  assert.equal((await f.call(route+'/catalog',{headers})).status,200);
  denied(await f.call(route+'/catalog',{headers:{...auth(login.data.token),...proof(b)}}),401,'DEVICE_PROOF_REQUIRED');
  denied(await f.call(path({...s,tenantId:randomUUID()})+'/catalog',{headers}),403,'SCOPE_DENIED');
  denied(await f.post(route+'/catalog',{expectedVersion:1,catalog:menuFixture()},headers),403,'FORBIDDEN');
  denied(await f.call(route+'/catalog/versions/1',{headers}),403,'FORBIDDEN');
  denied(await f.call(route+'/financial-config',{headers}),403,'FORBIDDEN');
  const q=await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:1,optionIds:['egg']},headers);assert.equal(q.data.subtotalIdr,40000);
  assert.equal((await f.post(route+`/devices/${a.id}/revoke`,{},auth(owner))).status,200);
  denied(await f.post(route+'/catalog/quote',{expectedVersion:1,itemId:'rice',qty:1,optionIds:['egg']},headers),401,'UNAUTHENTICATED');
});

test('financial profiles are explicit immutable effective-dated drafts, with no approval bypass',async t=>{
  const f=await fixture(t);await f.bootstrap();const route=path(f.scope);const owner=await f.owner();const headers=auth(owner);
  assert.deepEqual((await f.call(route+'/financial-config',{headers})).data,{version:0,draft:null,operationalReady:false});
  denied(await f.post(route+'/financial-config/activate',{expectedVersion:0},headers),409,'FINANCIAL_CONFIGURATION_REQUIRED');
  const draft=financialFixture(f.now());denied(await f.post(route+'/financial-config',{...draft,taxBps:-1},headers),400,'INVALID_NUMBER');
  denied(await f.post(route+'/financial-config',{...draft,effectiveAt:f.now()-1},headers),400,'INVALID_NUMBER');
  denied(await f.post(route+'/financial-config',{...draft,approved:true},headers),400,'INVALID_FIELDS');
  const first=await f.post(route+'/financial-config',draft,headers);assert.equal(first.status,200);assert.equal(first.data.version,1);assert.equal(first.data.draft.effectiveAt,draft.effectiveAt);
  denied(await f.post(route+'/financial-config',draft,headers),409,'VERSION_CONFLICT');
  const second=await f.post(route+'/financial-config',{...draft,expectedVersion:1,effectiveAt:draft.effectiveAt+60_000,taxBps:900},headers);assert.equal(second.status,200);assert.equal(second.data.version,2);
  assert.equal((await f.call(route+'/financial-config/versions/1',{headers})).data.draft.taxBps,800);
  denied(await f.post(route+'/financial-config/activate',{expectedVersion:2,approved:true},headers),400,'INVALID_FIELDS');
  denied(await f.post(route+'/financial-config/activate',{expectedVersion:2},headers),409,'FINANCIAL_APPROVAL_REQUIRED');
  await f.staff(owner,'MGR');const mgr=await f.login('staff-test',staffPassword);denied(await f.post(route+'/financial-config/activate',{expectedVersion:2},auth(mgr.data.token)),403,'FORBIDDEN');
  f.advance(120_000);denied(await f.post(route+'/financial-config/activate',{expectedVersion:2},headers),409,'FINANCIAL_APPROVAL_REQUIRED');
  assert.equal((await f.call('/api/v1/ready')).data.operationalReady,false);
  const audit=await f.call(route+'/audit',{headers});assert.equal(audit.data.identity.filter(x=>x.action==='FINANCIAL_DRAFT_CREATED').length,2);
});

test('v1 identity migration is additive, transactional and preserves credentials, scope and audit',async t=>{
  const f=await fixture(t);const s=await f.bootstrap();const owner=await f.owner();const device=await f.enroll(owner);await f.stop();
  const file=join(f.dir,'hub.sqlite');const db=openFixtureDb(f.dir);
  try{
    // Recreate the exact v1 table inventory in this synthetic fixture. No user/pilot data is involved.
    db.exec('DROP TABLE hub_customer_orders; DROP TABLE hub_customer_sessions; DROP TABLE hub_workspace_records; DROP TABLE hub_catalog_item_meta; DROP TABLE hub_outlet_branding; DROP TABLE hub_product_images; DROP TABLE hub_print_jobs; DROP TABLE hub_printers; DROP TABLE hub_pairing_codes; DROP TABLE hub_refunds; DROP TABLE hub_receipts; DROP TABLE hub_payments; DROP TABLE hub_approvals; DROP TABLE hub_kitchen_tickets; DROP TABLE hub_order_items; DROP TABLE hub_orders; DROP TABLE hub_cash_movements; DROP TABLE hub_shifts; DROP TABLE hub_tables; DROP TABLE hub_idempotency; DROP TABLE hub_stock_movements; DROP TABLE hub_recipes; DROP TABLE hub_ingredients; DROP TABLE hub_financial_activations; DROP TABLE hub_financial_approvals; DROP TABLE hub_outlet_details; DROP TABLE hub_catalog_versions; DROP TABLE hub_financial_drafts; PRAGMA user_version=1; CREATE TABLE hub_financial_drafts(conflict TEXT)');
    const before=db.prepare('SELECT password_hash FROM auth_users').get().password_hash;
    db.close();
    await assert.rejects(startHub({dataDir:f.dir,port:0,now:f.now}));
    const check=openFixtureDb(f.dir);try{assert.equal(check.prepare('PRAGMA user_version').get().user_version,1);assert.equal(check.prepare("SELECT count(*) n FROM sqlite_master WHERE name='hub_outlet_details'").get().n,0);assert.equal(check.prepare('SELECT password_hash FROM auth_users').get().password_hash,before);check.exec('DROP TABLE hub_financial_drafts');}finally{check.close();}
  }catch(error){try{db.close();}catch{}throw error;}
  await f.start();denied(await f.call(path(s)+'/me',{headers:auth(owner)}),401,'UNAUTHENTICATED');const fresh=await f.owner();
  assert.equal((await f.call(path(s)+'/devices',{headers:auth(fresh)})).data[0].id,device.id);
  assert.equal((await f.call(path(s)+'/catalog',{headers:auth(fresh)})).data.version,0);
  assert((await f.call(path(s)+'/audit',{headers:auth(fresh)})).data.identity.some(x=>x.action==='DEVICE_ENROLLED'));
  await f.stop();const migrated=f.db();try{assert.equal(migrated.prepare('PRAGMA user_version').get().user_version,6);assert.equal(migrated.prepare('SELECT count(*) n FROM tenants').get().n,1);}finally{migrated.close();}
});

test('outlet, catalog and financial writes roll back when atomic audit insert fails',async t=>{
  const f=await fixture(t);await f.bootstrap();await f.stop();const db=openFixtureDb(f.dir);db.exec("CREATE TRIGGER fixture_catalog_audit_failure BEFORE INSERT ON auth_audit WHEN NEW.action IN ('CATALOG_PUBLISHED','OUTLET_CONFIG_UPDATED','FINANCIAL_DRAFT_CREATED') BEGIN SELECT RAISE(ABORT,'FIXTURE_FAILURE'); END");db.close();
  await f.start();const owner=await f.owner();denied(await f.post(path(f.scope)+'/catalog',{expectedVersion:0,catalog:menuFixture()},auth(owner)),503,'HUB_UNAVAILABLE');
  assert.equal((await f.call(path(f.scope)+'/catalog',{headers:auth(owner)})).data.version,0);
  denied(await f.post(path(f.scope)+'/outlet',outletFixture(),auth(owner)),503,'HUB_UNAVAILABLE');
  assert.equal((await f.call(path(f.scope)+'/outlet',{headers:auth(owner)})).data.version,1);
  denied(await f.post(path(f.scope)+'/financial-config',financialFixture(f.now()),auth(owner)),503,'HUB_UNAVAILABLE');
  assert.equal((await f.call(path(f.scope)+'/financial-config',{headers:auth(owner)})).data.version,0);
});

test('catalog and financial revision timestamps reject retroactive publication after host clock rollback',async t=>{
  const f=await fixture(t);await f.bootstrap();const route=path(f.scope);let token=await f.owner();
  assert.equal((await f.post(route+'/catalog',{expectedVersion:0,catalog:menuFixture()},auth(token))).status,200);
  assert.equal((await f.post(route+'/financial-config',financialFixture(f.now()),auth(token))).status,200);
  await f.stop();f.advance(-1000);await f.start();token=await f.owner();
  denied(await f.post(route+'/catalog',{expectedVersion:1,catalog:menuFixture()},auth(token)),409,'CLOCK_CONFLICT');
  denied(await f.post(route+'/financial-config',{...financialFixture(f.now()),expectedVersion:1},auth(token)),409,'CLOCK_CONFLICT');
  assert.equal((await f.call(route+'/catalog',{headers:auth(token)})).data.version,1);
  assert.equal((await f.call(route+'/financial-config',{headers:auth(token)})).data.version,1);
});

test('authenticated multi-role workload has independent budgets while public and credential abuse remain bounded', async t=>{
  const f=await fixture(t); await f.bootstrap();
  const owner=await f.owner(); await f.staff(owner,'WAIT');
  const device=await f.enroll(owner,'Waiter workload','WAITER');
  const waiter=(await f.login('staff-test',staffPassword,device)).data.token;
  assert.ok(waiter);
  const endpoint=path(f.scope)+'/me';
  const waitHeaders={...auth(waiter),'X-Tavora-Device-Id':device.id,'X-Tavora-Device-Secret':device.secret};
  // 160 legitimate reads in parallel across two distinct identities exceeded the former shared 120 cap.
  for(let batch=0;batch<10;batch++){
    const results=await Promise.all(Array.from({length:16},(_,i)=>f.call(path(f.scope)+['/tables','/catalog','/orders','/me'][i%4],{headers:i%2?auth(owner):waitHeaders})));
    assert.ok(results.every(r=>r.status===200));
  }
  for(let batch=0;batch<26;batch++){
    const results=await Promise.all(Array.from({length:20},()=>f.call(endpoint,{headers:auth(owner)})));
    assert.ok(results.every(r=>r.status===200));
  }
  denied(await f.call(endpoint,{headers:auth(owner)}),429,'RATE_LIMITED');
  assert.equal((await f.call(endpoint,{headers:waitHeaders})).status,200);
  for(let batch=0;batch<6;batch++){
    const results=await Promise.all(Array.from({length:20},()=>f.call('/api/v1/health')));
    assert.ok(results.every(r=>[200,429].includes(r.status)));
  }
  denied(await f.call('/api/v1/health'),429,'RATE_LIMITED');
  assert.equal((await f.call(endpoint,{headers:waitHeaders})).status,200);
  f.advance(60000);
  assert.equal((await f.call('/api/v1/health')).status,200);
});
