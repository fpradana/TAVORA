// Execution F: Consistent SQLite backup, AES-256-GCM authenticated encryption, preflight & isolated restore.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { claimNewWindowsPaths, privateWindowsPaths } from './windows-acl.mjs';
import { openHubStore } from './store.mjs';

const FORMAT = 1;
const MIN_PASSPHRASE = 12;

function deriveKey(passphrase, salt) {
  if (typeof passphrase !== 'string' || passphrase.length < MIN_PASSPHRASE) throw Error('BACKUP_WEAK_PASSPHRASE');
  return scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
}

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function countSummary(db) {
  const count = table => {
    const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    return exists ? Number(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n) : 0;
  };
  return {
    orders: count('hub_orders'),
    payments: count('hub_payments'),
    shifts: count('hub_shifts'),
    stockMovements: count('hub_stock_movements'),
    auditEvents: count('auth_audit') + count('hub_security_audit'),
  };
}

/**
 * Create a consistent, AES-256-GCM encrypted backup from a stopped or idle Local Hub directory.
 * Never modifies the live database.
 */
export async function createEncryptedBackup(dataDir, backupFile, passphrase, { now = Date.now } = {}) {
  const dir = resolve(dataDir);
  const outPath = resolve(backupFile);
  if (outPath.startsWith(dir)) throw Error('BACKUP_OUTSIDE_DATA_DIR_REQUIRED');
  const dbPath = join(dir, 'hub.sqlite');
  if (!existsSync(dbPath)) throw Error('BACKUP_SOURCE_MISSING');

  // Verify hub integrity before backup by opening via read-only SQLite + VACUUM INTO temp snapshot.
  const tmpSnap = `${outPath}.snap-${randomBytes(8).toString('hex')}.sqlite`;
  const src = new DatabaseSync(dbPath, { readOnly: true });
  let schemaVersion, profileRow, counts;
  try {
    schemaVersion = src.prepare('PRAGMA user_version').get().user_version;
    profileRow = src.prepare('SELECT tenant_id, outlet_id FROM hub_profile WHERE singleton=1').get();
    counts = countSummary(src);
    src.exec(`VACUUM INTO '${tmpSnap.replaceAll("'", "''")}'`);
  } finally {
    src.close();
  }

  let plaintext;
  try {
    plaintext = readFileSync(tmpSnap);
  } finally {
    try { unlinkSync(tmpSnap); } catch {}
  }

  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = deriveKey(passphrase, salt);
  const manifest = {
    format: FORMAT,
    schemaVersion,
    tenantId: profileRow?.tenant_id ?? null,
    outletId: profileRow?.outlet_id ?? null,
    plaintextBytes: plaintext.length,
    plaintextSha256: sha256Hex(plaintext),
    counts,
    createdAt: now(),
  };
  const aad = Buffer.from(JSON.stringify(manifest), 'utf8');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const bundle = {
    manifest,
    kdf: { alg: 'scrypt', N: 16384, r: 8, p: 1, saltHex: salt.toString('hex') },
    cipher: { alg: 'aes-256-gcm', ivHex: iv.toString('hex'), tagHex: tag.toString('hex') },
    ciphertextB64: ciphertext.toString('base64'),
  };
  writeFileSync(outPath, JSON.stringify(bundle), { encoding: 'utf8', mode: 0o600 });
  claimNewWindowsPaths([outPath]);
  return { backupFile: outPath, manifest };
}

/**
 * Preflight & decrypt backup in memory without touching any live or target directory.
 */
export function preflightRestore(backupFile, passphrase, { maxSupportedSchema = 6 } = {}) {
  let bundle;
  try {
    bundle = JSON.parse(readFileSync(resolve(backupFile), 'utf8'));
  } catch {
    throw Error('BACKUP_CORRUPT_FORMAT');
  }
  if (!bundle?.manifest || bundle.manifest.format !== FORMAT || !bundle.kdf || !bundle.cipher || typeof bundle.ciphertextB64 !== 'string') {
    throw Error('BACKUP_CORRUPT_FORMAT');
  }
  if (!Number.isInteger(bundle.manifest.schemaVersion) || bundle.manifest.schemaVersion < 1 || bundle.manifest.schemaVersion > maxSupportedSchema) {
    throw Error('BACKUP_INCOMPATIBLE_SCHEMA');
  }

  const salt = Buffer.from(bundle.kdf.saltHex, 'hex');
  const iv = Buffer.from(bundle.cipher.ivHex, 'hex');
  const tag = Buffer.from(bundle.cipher.tagHex, 'hex');
  const key = deriveKey(passphrase, salt);
  const aad = Buffer.from(JSON.stringify(bundle.manifest), 'utf8');

  let plaintext;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    plaintext = Buffer.concat([decipher.update(Buffer.from(bundle.ciphertextB64, 'base64')), decipher.final()]);
  } catch {
    throw Error('BACKUP_AUTH_FAILED');
  }

  if (plaintext.length !== bundle.manifest.plaintextBytes || sha256Hex(plaintext) !== bundle.manifest.plaintextSha256) {
    throw Error('BACKUP_INTEGRITY_MISMATCH');
  }
  return { manifest: bundle.manifest, plaintext };
}

/**
 * Restore verified backup ONLY into a fresh, empty, isolated directory (never overwrites live data).
 */
export async function restoreToIsolatedDirectory(backupFile, targetDir, passphrase) {
  const dir = resolve(targetDir);
  if (existsSync(dir) && readdirSync(dir).length > 0) throw Error('RESTORE_REQUIRES_EMPTY_DIRECTORY');
  const { manifest, plaintext } = preflightRestore(backupFile, passphrase);

  if (process.platform === 'win32') privateWindowsPaths([dirname(dir)]);
  if (!existsSync(dir)) {
    mkdirSync(dir, { mode: 0o700 });
    claimNewWindowsPaths([dir]);
  }
  const dbPath = join(dir, 'hub.sqlite');
  writeFileSync(dbPath, plaintext, { mode: 0o600 });
  claimNewWindowsPaths([dbPath]);

  // Verify restored SQLite integrity, migrations, and exact record reconciliation via real openHubStore.
  const store = openHubStore(dir);
  try {
    const check = await store.tx(null, async q => {
      const qc = await q.get('PRAGMA quick_check');
      const fk = await q.get('PRAGMA foreign_key_check');
      const orders = Number((await q.get('SELECT COUNT(*) AS n FROM hub_orders')).n);
      const payments = Number((await q.get('SELECT COUNT(*) AS n FROM hub_payments')).n);
      const shifts = Number((await q.get('SELECT COUNT(*) AS n FROM hub_shifts')).n);
      const stockMovements = Number((await q.get('SELECT COUNT(*) AS n FROM hub_stock_movements')).n);
      return { quickCheck: qc.quick_check, foreignKeyError: Boolean(fk), counts: { orders, payments, shifts, stockMovements } };
    });
    if (check.quickCheck !== 'ok' || check.foreignKeyError) throw Error('RESTORE_INTEGRITY_FAILED');
    for (const key of ['orders', 'payments', 'shifts', 'stockMovements']) {
      if (check.counts[key] !== manifest.counts[key]) throw Error('RESTORE_COUNT_MISMATCH');
    }
    return { restoredDir: dir, manifest, verifiedCounts: check.counts };
  } finally {
    await store.close();
  }
}
