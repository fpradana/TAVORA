// Execution D: Authenticated LAN pairing, device replacement, and TLS fingerprint utilities.
import { createHash, randomBytes, randomUUID, X509Certificate } from 'node:crypto';
import { AuthError, constantEqual, digest } from './auth.mjs';

const require = (ok, code, status = 400) => { if (!ok) throw new AuthError(code, status); };
const scope = s => [s.tenantId, s.outletId];
const tokenPattern = /^[a-f0-9]{64}$/;
const deviceKinds = new Set(['TERMINAL', 'WAITER', 'KDS']);
export const PAIRING_TTL_MS = 10 * 60_000;

export const lanSchema = `
CREATE TABLE hub_pairing_codes (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 code_hash TEXT NOT NULL UNIQUE,
 device_name TEXT NOT NULL, device_kind TEXT NOT NULL CHECK(device_kind IN ('TERMINAL','WAITER','KDS')),
 issued_by TEXT NOT NULL, issued_at_ms INTEGER NOT NULL CHECK(issued_at_ms>=0),
 expires_at_ms INTEGER NOT NULL CHECK(expires_at_ms>issued_at_ms),
 used_at_ms INTEGER, enrolled_device_id TEXT,
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,issued_by) REFERENCES auth_users(tenant_id,id)
);
`;

export function certFingerprintSha256(certPem) {
  require(typeof certPem === 'string' && certPem.includes('BEGIN CERTIFICATE'), 'HUB_INVALID_TLS_CERT', 500);
  const cert = new X509Certificate(certPem);
  return createHash('sha256').update(cert.raw).digest('hex');
}

export function createLanPairing(now, audit, hubFingerprint = null) {
  const text = (v, max) => {
    require(typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\x00-\x1f\x7f]/.test(v), 'INVALID_TEXT');
    return v.trim();
  };

  return {
    async issuePairing(q, s, input) {
      require(!s.deviceId && s.capabilities.includes('device.manage'), 'FORBIDDEN', 403);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const name = text(input.name, 100);
      require(deviceKinds.has(input.kind), 'INVALID_DEVICE_KIND');
      const ttl = input.ttlMs === undefined ? PAIRING_TTL_MS : input.ttlMs;
      require(Number.isSafeInteger(ttl) && ttl >= 30_000 && ttl <= 30 * 60_000, 'INVALID_TTL');
      const id = randomUUID();
      const code = randomBytes(32).toString('hex');
      const at = now();
      const expiresAt = at + ttl;
      await q.run(
        'INSERT INTO hub_pairing_codes VALUES(?,?,?,?,?,?,?,?,?,NULL,NULL)',
        id, ...scope(s), digest(code), name, input.kind, s.userId, at, expiresAt,
      );
      await audit(q, s, 'PAIRING_CODE_ISSUED', id);
      return {
        pairingId: id,
        code,
        deviceName: name,
        deviceKind: input.kind,
        expiresAt,
        hubFingerprintSha256: hubFingerprint,
      };
    },

    // Unauthenticated device exchanges expiring single-use pairing code for device credentials.
    async claimPairing(q, tenantId, outletId, input) {
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      require(typeof input.code === 'string' && tokenPattern.test(input.code), 'PAIRING_DENIED', 403);
      const codeHash = digest(input.code);
      const row = await q.get(
        'SELECT * FROM hub_pairing_codes WHERE tenant_id=? AND outlet_id=? AND code_hash=?',
        tenantId, outletId, codeHash,
      );
      const at = now();
      require(row && row.used_at_ms === null && at >= row.issued_at_ms && at < row.expires_at_ms && constantEqual(row.code_hash, codeHash), 'PAIRING_DENIED', 403);

      const deviceId = randomUUID();
      const secret = randomBytes(32).toString('hex');
      const changed = await q.run(
        'UPDATE hub_pairing_codes SET used_at_ms=?, enrolled_device_id=? WHERE id=? AND used_at_ms IS NULL',
        at, deviceId, row.id,
      );
      require(changed.changes === 1, 'PAIRING_DENIED', 403);
      await q.run(
        'INSERT INTO devices(tenant_id,outlet_id,id,name,kind,status,public_key,receipt_prefix) VALUES(?,?,?,?,?,?,?,?)',
        tenantId, outletId, deviceId, row.device_name, row.device_kind, 'ACTIVE', 'LAN_TLS_PAIRED', deviceId.replaceAll('-', '').slice(0, 16),
      );
      await q.run(
        'INSERT INTO auth_device_keys(tenant_id,outlet_id,device_id,secret_hash) VALUES(?,?,?,?)',
        tenantId, outletId, deviceId, digest(secret),
      );
      await q.run(
        'INSERT INTO auth_audit(id,tenant_id,outlet_id,actor_id,action,target_id,at_ms) VALUES(?,?,?,?,?,?,?)',
        randomUUID(), tenantId, outletId, row.issued_by, 'DEVICE_PAIRED', deviceId, at,
      );
      return {
        deviceId,
        deviceSecret: secret,
        name: row.device_name,
        kind: row.device_kind,
        hubFingerprintSha256: hubFingerprint,
      };
    },

    async replaceDevice(q, s, oldDeviceId, input) {
      require(!s.deviceId && s.capabilities.includes('device.manage'), 'FORBIDDEN', 403);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const old = await q.get(
        'SELECT * FROM devices WHERE tenant_id=? AND outlet_id=? AND id=?',
        ...scope(s), oldDeviceId,
      );
      require(old, 'NOT_FOUND', 404);
      const name = input.name ? text(input.name, 100) : old.name;
      const kind = input.kind ?? old.kind;
      require(deviceKinds.has(kind), 'INVALID_DEVICE_KIND');

      const at = now();
      await q.run("UPDATE devices SET status='REVOKED' WHERE tenant_id=? AND outlet_id=? AND id=?", ...scope(s), oldDeviceId);
      await q.run('UPDATE auth_sessions SET revoked=1 WHERE tenant_id=? AND device_id=? AND revoked=0', s.tenantId, oldDeviceId);

      const newId = randomUUID();
      const secret = randomBytes(32).toString('hex');
      await q.run(
        'INSERT INTO devices(tenant_id,outlet_id,id,name,kind,status,public_key,receipt_prefix) VALUES(?,?,?,?,?,?,?,?)',
        ...scope(s), newId, name, kind, 'ACTIVE', 'LAN_TLS_PAIRED', newId.replaceAll('-', '').slice(0, 16),
      );
      await q.run(
        'INSERT INTO auth_device_keys(tenant_id,outlet_id,device_id,secret_hash) VALUES(?,?,?,?)',
        ...scope(s), newId, digest(secret),
      );
      await audit(q, s, 'DEVICE_REPLACED', `${oldDeviceId}->${newId}`);
      return { replacedDeviceId: oldDeviceId, deviceId: newId, deviceSecret: secret, name, kind };
    },
  };
}
