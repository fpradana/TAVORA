import { DatabaseSync } from 'node:sqlite';
import { privateWindowsPaths, claimNewWindowsPaths } from './windows-acl.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { closeSync, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, statfsSync, unlinkSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, validUUID } from './auth.mjs';
import { configurationSchema } from './configuration.mjs';
import { financialSchema } from './financial.mjs';
import { operationsSchema, workspaceSchema } from './operations.mjs';
import { inventorySchema } from './inventory.mjs';
import { lanSchema } from './lan.mjs';
import { printingSchema } from './printing.mjs';
import { mediaSchema } from './media.mjs';

const v3Schema = financialSchema + operationsSchema + inventorySchema;
const v4Schema = lanSchema + printingSchema;
const v5Schema = mediaSchema;

const repo = fileURLToPath(new URL('../../', import.meta.url));
const identitySchema = readFileSync(new URL('../../rc114/app/packages/auth-core/lab.sql', import.meta.url), 'utf8');
const databaseName = 'hub.sqlite';
const lockName = 'HUB_RUNNING.lock';
const files = new Set([databaseName, databaseName + '-wal', databaseName + '-shm', databaseName + '-journal', lockName]);
const applicationId = 0x54415648;
const version = 6;
export const bootstrapTtl = 15 * 60_000;
const tokenPattern = /^[a-f0-9]{64}$/;

const schema = `
CREATE TABLE hub_profile (
 singleton INTEGER PRIMARY KEY CHECK (singleton=1),
 bootstrap_hash TEXT, issued_ms INTEGER, expires_ms INTEGER,
 tenant_id TEXT, outlet_id TEXT, owner_id TEXT,
 FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY (tenant_id,owner_id) REFERENCES auth_users(tenant_id,id),
 CHECK ((bootstrap_hash IS NOT NULL AND issued_ms IS NOT NULL AND expires_ms IS NOT NULL
          AND issued_ms>=0 AND expires_ms>issued_ms AND tenant_id IS NULL AND outlet_id IS NULL AND owner_id IS NULL)
     OR (bootstrap_hash IS NULL AND issued_ms IS NULL AND expires_ms IS NULL
          AND tenant_id IS NOT NULL AND outlet_id IS NOT NULL AND owner_id IS NOT NULL))
);
CREATE TABLE hub_security_audit (
 id TEXT PRIMARY KEY, at_ms INTEGER NOT NULL CHECK (at_ms>=0),
 event TEXT NOT NULL CHECK (event IN ('BOOTSTRAP_ISSUED','BOOTSTRAP_ROTATED','BOOTSTRAP_COMPLETED',
   'BOOTSTRAP_DENIED','LOGIN_DENIED','AUTHORIZATION_DENIED','REQUEST_DENIED','RATE_LIMITED','SESSIONS_REVOKED_ON_START')),
 tenant_id TEXT, outlet_id TEXT, actor_id TEXT, affected INTEGER CHECK (affected>=0),
 FOREIGN KEY (tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY (tenant_id,actor_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TRIGGER hub_one_tenant BEFORE INSERT ON tenants WHEN EXISTS (SELECT 1 FROM tenants)
 BEGIN SELECT RAISE(ABORT,'HUB_SINGLE_TENANT'); END;
CREATE TRIGGER hub_one_outlet BEFORE INSERT ON outlets WHEN EXISTS (SELECT 1 FROM outlets)
 BEGIN SELECT RAISE(ABORT,'HUB_SINGLE_OUTLET'); END;
CREATE TRIGGER hub_bound_profile BEFORE UPDATE ON hub_profile WHEN OLD.tenant_id IS NOT NULL
 BEGIN SELECT RAISE(ABORT,'HUB_SCOPE_IMMUTABLE'); END;
CREATE TRIGGER hub_profile_delete BEFORE DELETE ON hub_profile BEGIN SELECT RAISE(ABORT,'HUB_SCOPE_IMMUTABLE'); END;
CREATE TRIGGER hub_audit_update BEFORE UPDATE ON hub_security_audit BEGIN SELECT RAISE(ABORT,'AUDIT_IMMUTABLE'); END;
CREATE TRIGGER hub_audit_delete BEFORE DELETE ON hub_security_audit BEGIN SELECT RAISE(ABORT,'AUDIT_IMMUTABLE'); END;
CREATE TRIGGER hub_auth_audit_update BEFORE UPDATE ON auth_audit BEGIN SELECT RAISE(ABORT,'AUDIT_IMMUTABLE'); END;
CREATE TRIGGER hub_auth_audit_delete BEFORE DELETE ON auth_audit BEGIN SELECT RAISE(ABORT,'AUDIT_IMMUTABLE'); END;
`;

export function assertSupportedNode() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13)) throw Error('HUB_NODE_22_REQUIRED');
}

function dataPath(dir, create = false) {
  if (typeof dir !== 'string' || !isAbsolute(dir)) throw Error('HUB_ABSOLUTE_DATA_DIRECTORY_REQUIRED');
  const path = resolve(dir);
  const rel = relative(repo, path);
  if (!rel || (!rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel))) {
    throw Error('HUB_DATA_OUTSIDE_REPOSITORY_REQUIRED');
  }
  // Refuse redirected ancestors before creating or opening the database.
  for (let cursor = dirname(path); ; cursor = dirname(cursor)) {
    const stat = lstatSync(cursor);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('HUB_UNSAFE_DIRECTORY');
    if (existsSync(join(cursor, '.git'))) throw Error('HUB_DATA_OUTSIDE_REPOSITORY_REQUIRED');
    if (dirname(cursor) === cursor) break;
  }
  if (process.platform !== 'win32') {
    const parent = lstatSync(dirname(path));
    if (parent.mode & 0o077 || parent.uid !== process.getuid()) throw Error('HUB_PRIVATE_PARENT_REQUIRED');
  }
  if (create) {
    if (process.platform === 'win32') privateWindowsPaths([dirname(path)]);
    try { mkdirSync(path, { mode: 0o700 }); claimNewWindowsPaths([path]); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('HUB_UNSAFE_DIRECTORY');
  if (process.platform !== 'win32' && (stat.mode & 0o077 || stat.uid !== process.getuid())) throw Error('HUB_PRIVATE_DIRECTORY_REQUIRED');
  if (process.platform === 'linux') {
    const local = new Set([0xef53, 0x58465342, 0x9123683e, 0x2fc12fc1, 0xf2f52010, 0x794c7630]);
    if (!local.has(statfsSync(path).type >>> 0)) throw Error('HUB_LOCAL_FILESYSTEM_REQUIRED');
  } else if (process.platform !== 'win32') throw Error('HUB_HOST_UNSUPPORTED');
  return path;
}

function inspectFiles(dir) {
  const paths = [dirname(dir), dir];
  for (const name of readdirSync(dir)) {
    if (!files.has(name)) throw Error('HUB_FOREIGN_DATA_DIRECTORY');
    const path = join(dir, name);
    paths.push(path);
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) throw Error('HUB_UNSAFE_DATA_FILE');
    if (process.platform !== 'win32' && (stat.mode & 0o077 || stat.uid !== process.getuid())) throw Error('HUB_PRIVATE_DATA_FILE_REQUIRED');
  }
  if (process.platform === 'win32') privateWindowsPaths(paths);
}

function acquire(dir) {
  inspectFiles(dir);
  const path = join(dir, lockName);
  let fd;
  try { fd = openSync(path, 'wx', 0o600); }
  catch (error) { if (error.code === 'EEXIST') throw Error('HUB_ALREADY_RUNNING_OR_STALE_LOCK'); throw error; }
  const owned = fstatSync(fd);
  try { claimNewWindowsPaths([path]); } catch (error) { closeSync(fd); throw error; }
  return () => {
    closeSync(fd);
    const current = lstatSync(path);
    if (!current.isFile() || current.nlink !== 1 || current.dev !== owned.dev || current.ino !== owned.ino) throw Error('HUB_LOCK_CHANGED');
    unlinkSync(path);
  };
}

function configure(db) {
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=1000;');
  if (db.prepare('PRAGMA journal_mode=WAL').get().journal_mode !== 'wal') throw Error('HUB_WAL_UNAVAILABLE');
  db.exec('PRAGMA synchronous=FULL;');
}

function verifyProfile(db) {
  const storedVersion=db.prepare('PRAGMA user_version').get().user_version;
  if(db.prepare('PRAGMA application_id').get().application_id!==applicationId || ![1,2,3,version].includes(storedVersion))throw Error('HUB_DATABASE_PROFILE_MISMATCH');
  if(storedVersion>=2 && db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('hub_outlet_details','hub_catalog_versions','hub_financial_drafts')").get().n!==3)throw Error('HUB_DATABASE_PROFILE_MISMATCH');
  if(storedVersion>=3 && db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('hub_financial_approvals','hub_orders','hub_shifts','hub_stock_movements')").get().n!==4)throw Error('HUB_DATABASE_PROFILE_MISMATCH');
  if(storedVersion===version && db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('hub_pairing_codes','hub_printers','hub_print_jobs')").get().n!==3)throw Error('HUB_DATABASE_PROFILE_MISMATCH');
  const profile = db.prepare('SELECT * FROM hub_profile WHERE singleton=1').get();
  if (!profile) throw Error('HUB_DATABASE_PROFILE_MISMATCH');
  const tenants = db.prepare('SELECT tenant_id FROM tenants').all();
  const outlets = db.prepare('SELECT tenant_id,id FROM outlets').all();
  const owners = db.prepare('SELECT tenant_id,id FROM auth_users WHERE is_owner=1').all();
  if (profile.tenant_id === null) {
    if (tenants.length || outlets.length || owners.length || !tokenPattern.test(profile.bootstrap_hash)) throw Error('HUB_DATABASE_SCOPE_MISMATCH');
  } else if (tenants.length !== 1 || outlets.length !== 1 || owners.length !== 1 || !validUUID(profile.tenant_id) || !validUUID(profile.outlet_id) || !validUUID(profile.owner_id) || tenants[0].tenant_id !== profile.tenant_id || outlets[0].tenant_id !== profile.tenant_id || outlets[0].id !== profile.outlet_id || owners[0].tenant_id !== profile.tenant_id || owners[0].id !== profile.owner_id) {
    throw Error('HUB_DATABASE_SCOPE_MISMATCH');
  }
  if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok' || db.prepare('PRAGMA foreign_key_check').get()) throw Error('HUB_DATABASE_INTEGRITY_FAILED');
  return storedVersion;
}

function transactionAdapter(db, claimSidecars) {
  let tail = Promise.resolve();
  const bind = values => values.map(value => typeof value === 'boolean' ? Number(value) : value);
  const q = {
    run: async (sql, ...values) => db.prepare(sql).run(...bind(values)),
    get: async (sql, ...values) => db.prepare(sql).get(...bind(values)),
    all: async (sql, ...values) => db.prepare(sql).all(...bind(values)),
  };
  return {
    tx(_tenant, fn) {
      const task = tail.then(async () => {
        db.exec('BEGIN IMMEDIATE');
        try { claimSidecars(); const result = await fn(q); db.exec('COMMIT'); return result; }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      });
      tail = task.catch(() => {});
      return task;
    },
    async close() { await tail; db.close(); },
  };
}

export function clockFrom(now = Date.now) {
  let last = 0;
  return () => {
    const time = now();
    if (!Number.isSafeInteger(time) || time < last || time > Number.MAX_SAFE_INTEGER - 8 * 3600_000) throw Error('HUB_CLOCK_INVALID');
    last = time;
    return time;
  };
}

export async function securityEvent(q, now, event, scope = null, actor = null, affected = null) {
  await q.run('INSERT INTO hub_security_audit VALUES(?,?,?,?,?,?,?)', randomUUID(), now(), event, scope?.tenant_id ?? null, scope?.outlet_id ?? null, actor, affected);
}

export async function profile(q) {
  return q.get('SELECT * FROM hub_profile WHERE singleton=1');
}

function sidecarOwner(root) {
  const names = [databaseName+'-wal', databaseName+'-shm', databaseName+'-journal'];
  let existing = new Set(names.filter(name=>existsSync(join(root,name))));
  return () => {
    if (process.platform !== 'win32') return;
    const present = names.filter(name=>existsSync(join(root,name)));
    claimNewWindowsPaths(present.filter(name=>!existing.has(name)).map(name=>join(root,name)));
    existing = new Set(present);
  };
}

function newBootstrap(now) {
  const token = randomBytes(32).toString('hex');
  const issued = now();
  return { token, issued, expiresAt: issued + bootstrapTtl };
}

// The token is returned once to the trusted local initializer; only its digest is persisted.
export async function initializeHub(dir, { now = Date.now } = {}) {
  assertSupportedNode();
  const root = dataPath(dir, true);
  const release = acquire(root);
  let db, claimSidecars;
  try {
    if (readdirSync(root).some(name => name !== lockName)) throw Error('HUB_INITIALIZATION_REQUIRES_EMPTY_DIRECTORY');
    const path = join(root, databaseName);
    closeSync(openSync(path, 'wx', 0o600));
    claimNewWindowsPaths([path]);
    claimSidecars = sidecarOwner(root);
    db = new DatabaseSync(path);
    configure(db);
    const clock = clockFrom(now);
    const boot = newBootstrap(clock);
    db.exec('BEGIN IMMEDIATE');
    try {
      claimSidecars();
      db.exec(identitySchema + schema + configurationSchema + v3Schema + v4Schema + v5Schema + workspaceSchema + `PRAGMA application_id=${applicationId}; PRAGMA user_version=${version};`);
      db.prepare('INSERT INTO hub_profile(singleton,bootstrap_hash,issued_ms,expires_ms) VALUES(1,?,?,?)').run(digest(boot.token), boot.issued, boot.expiresAt);
      db.prepare('INSERT INTO hub_security_audit(id,at_ms,event) VALUES(?,?,?)').run(randomUUID(), clock(), 'BOOTSTRAP_ISSUED');
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    claimSidecars();
    return { token: boot.token, expiresAt: boot.expiresAt };
  } finally { try { db?.close(); } finally { try { claimSidecars?.(); } catch {} release(); } }
}

export function openHubStore(dir) {
  assertSupportedNode();
  const root = dataPath(dir);
  const release = acquire(root);
  let db;
  try {
    const path = join(root, databaseName);
    const claimSidecars = sidecarOwner(root);
    const check = new DatabaseSync(path, { readOnly: true });
    let storedVersion;
    try { storedVersion=verifyProfile(check); claimSidecars(); } finally { check.close(); }
    claimSidecars();
    db = new DatabaseSync(path);
    configure(db);
    claimSidecars();
    if(storedVersion<version){
      db.exec('BEGIN IMMEDIATE');
      try {
        claimSidecars();
        if(storedVersion<2) db.exec(configurationSchema);
        if(storedVersion<3) db.exec(v3Schema);
        if(storedVersion<4) db.exec(v4Schema);
        if(storedVersion<5) db.exec(v5Schema);
        if(storedVersion<6) db.exec(workspaceSchema);
        db.exec(`PRAGMA user_version=${version};`);
        db.exec('COMMIT');
      } catch(error){db.exec('ROLLBACK');throw error;}
    }
    const store = transactionAdapter(db, claimSidecars);
    return { tx: store.tx, async close() { try { await store.close(); } finally { claimSidecars(); release(); } } };
  } catch (error) { try { db?.close(); } finally { release(); } throw error; }
}

export async function rotateBootstrap(dir, { now = Date.now } = {}) {
  const store = openHubStore(dir);
  try {
    const clock = clockFrom(now);
    return await store.tx(null, async q => {
      const current = await profile(q);
      if (current.tenant_id !== null) throw Error('HUB_ALREADY_BOOTSTRAPPED');
      const boot = newBootstrap(clock);
      await q.run('UPDATE hub_profile SET bootstrap_hash=?,issued_ms=?,expires_ms=? WHERE singleton=1', digest(boot.token), boot.issued, boot.expiresAt);
      await securityEvent(q, clock, 'BOOTSTRAP_ROTATED');
      return { token: boot.token, expiresAt: boot.expiresAt };
    });
  } finally { await store.close(); }
}

// Cold local recovery of a lost bootstrap response: expose only scope identifiers, never credentials.
export function readHubScope(dir) {
  assertSupportedNode();
  const root = dataPath(dir);
  const release = acquire(root);
  let db;
  const claimSidecars = sidecarOwner(root);
  try {
    db = new DatabaseSync(join(root, databaseName), { readOnly: true });
    try { verifyProfile(db); } finally { claimSidecars(); }
    const current = db.prepare('SELECT tenant_id,outlet_id FROM hub_profile WHERE singleton=1').get();
    claimSidecars();
    return current.tenant_id ? { identityReady: true, tenantId: current.tenant_id, outletId: current.outlet_id } : { identityReady: false };
  } finally { try { db?.close(); } finally { claimSidecars(); release(); } }
}
