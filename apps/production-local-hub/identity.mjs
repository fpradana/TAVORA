import { randomBytes, randomUUID } from 'node:crypto';
import { AuthService, AuthError, constantEqual, digest } from './auth.mjs';
import { profile, securityEvent } from './store.mjs';

const tokenPattern = /^[a-f0-9]{64}$/;
const timezones = new Set(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura']);
const modes = new Set(['QUICK', 'FULL']);
const deviceKinds = new Set(['TERMINAL', 'WAITER', 'KDS']);
const require = (condition, code, status = 400) => { if (!condition) throw new AuthError(code, status); };

export function createIdentity(store, now) {
  // Core provisioning validates credentials; the one-time gate and consumption share its transaction.
  const auth = new AuthService(store, {
    now,
    provisioningPolicy: {
      async allocate(q, tenantId, resource) {
        require(resource === 'users' && (await profile(q)).tenant_id === tenantId, 'FORBIDDEN', 403);
      },
      async beforeProvision(q, input) {
        const current = await profile(q);
        const time = now();
        require(current.tenant_id === null && tokenPattern.test(input.token) &&
          time >= current.issued_ms && time < current.expires_ms &&
          constantEqual(current.bootstrap_hash, digest(input.token)), 'BOOTSTRAP_DENIED', 403);
      },
      async afterProvision(q, input, result) {
        // These are identity metadata only; no approved operational or stock policy exists yet.
        await q.run('UPDATE tenants SET timezone=? WHERE tenant_id=?', input.timezone, result.tenantId);
        await q.run('UPDATE outlets SET timezone=?,mode=?,stock_policy=? WHERE tenant_id=? AND id=?', input.timezone, input.mode, 'UNCONFIGURED', result.tenantId, result.outletId);
        const change = await q.run('UPDATE hub_profile SET bootstrap_hash=NULL,issued_ms=NULL,expires_ms=NULL,tenant_id=?,outlet_id=?,owner_id=? WHERE singleton=1 AND tenant_id IS NULL', result.tenantId, result.outletId, result.userId);
        require(change.changes === 1, 'BOOTSTRAP_DENIED', 403);
        await securityEvent(q, now, 'BOOTSTRAP_COMPLETED', await profile(q), result.userId);
      },
    },
  });

  const currentScope = () => store.tx(null, profile);
  async function requireScope(tenantId, outletId) {
    const current = await currentScope();
    require(current.tenant_id === tenantId && current.outlet_id === outletId, 'SCOPE_DENIED', 403);
  }

  // A device session needs proof of its enrolled device on every request, not a client-selected actor.
  async function withScope(tenantId, outletId, token, proof, fn) {
    await requireScope(tenantId, outletId);
    return auth.authorized(tenantId, token, async (q, session) => {
      const current=await profile(q);
      require(current.tenant_id===tenantId && current.outlet_id===outletId,'SCOPE_DENIED',403);
      require(session.outletId === outletId, 'SCOPE_DENIED', 403);
      if (session.deviceId) {
        require(proof.id === session.deviceId && tokenPattern.test(proof.secret ?? ''), 'DEVICE_PROOF_REQUIRED', 401);
        const key = await q.get('SELECT secret_hash FROM auth_device_keys WHERE tenant_id=? AND outlet_id=? AND device_id=?', tenantId, outletId, session.deviceId);
        require(key && constantEqual(key.secret_hash, digest(proof.secret)), 'DEVICE_PROOF_REQUIRED', 401);
      } else {
        require(proof.id === undefined && proof.secret === undefined, 'DEVICE_SCOPE_DENIED', 403);
      }
      return fn(q,session);
    });
  }
  const authorize=(tenantId,outletId,token,proof)=>withScope(tenantId,outletId,token,proof,(_q,session)=>session);

  async function bootstrap(input) {
    require(input.password.trim().length > 0, 'INVALID_PASSWORD');
    require(timezones.has(input.timezone), 'INVALID_TIMEZONE');
    require(modes.has(input.mode), 'INVALID_MODE');
    return auth.provision(input);
  }

  async function login(tenantId, outletId, input) {
    await requireScope(tenantId, outletId);
    const hasDevice = input.deviceId !== undefined;
    require(hasDevice === (input.deviceSecret !== undefined), 'INVALID_CREDENTIALS', 401);
    try { return await auth.login(tenantId, { ...input, outletId }); }
    catch (error) {
      if (error instanceof AuthError) throw new AuthError('INVALID_CREDENTIALS', 401);
      throw error;
    }
  }

  async function enroll(tenantId, outletId, token, input) {
    require(deviceKinds.has(input.kind), 'INVALID_DEVICE_KIND');
    const name = input.name.trim();
    require(name.length > 0 && name.length <= 100, 'INVALID_TEXT');
    return auth.authorized(tenantId, token, async (q, session) => {
      require(session.outletId === outletId && session.capabilities.includes('device.manage'), 'FORBIDDEN', 403);
      const id = randomUUID();
      const secret = randomBytes(32).toString('hex');
      await q.run('INSERT INTO devices(tenant_id,outlet_id,id,name,kind,status,public_key,receipt_prefix) VALUES(?,?,?,?,?,?,?,?)', tenantId, outletId, id, name, input.kind, 'ACTIVE', 'ONLINE_ONLY_UNBOUND', id.replaceAll('-', '').slice(0, 16));
      await q.run('INSERT INTO auth_device_keys(tenant_id,outlet_id,device_id,secret_hash) VALUES(?,?,?,?)', tenantId, outletId, id, digest(secret));
      await auth.audit(q, tenantId, session.userId, 'DEVICE_ENROLLED', id, outletId);
      return { id, kind: input.kind, secret };
    });
  }

  return {
    currentScope,
    bootstrap,
    login,
    authorize,
    withScope,
    auditMutation: (q,session,action,target) => auth.audit(q,session.tenantId,session.userId,action,target,session.outletId),
    enroll,
    logout: (tenant, token) => auth.logout(tenant, token),
    devices: (tenant, outlet, token) => auth.devices(tenant, token, outlet),
    revokeDevice: (tenant, outlet, token, device) => auth.revoke(tenant, token, outlet, device),
    createUser(tenant, outlet, token, input) {
      require(input.password.trim().length > 0, 'INVALID_PASSWORD');
      return auth.createUser(tenant, token, outlet, input);
    },
    revokeAccess: (tenant, outlet, token, user) => auth.removeAccess(tenant, token, outlet, user),
    async audit(tenantId, outletId, token) {
      return auth.authorized(tenantId, token, async (q, session) => {
        require(session.outletId === outletId && session.capabilities.includes('audit.read'), 'FORBIDDEN', 403);
        const identity = await q.all('SELECT id,actor_id,outlet_id,action,target_id,at_ms FROM auth_audit WHERE tenant_id=? AND (outlet_id=? OR (outlet_id IS NULL AND ?)) ORDER BY at_ms DESC,id DESC LIMIT 100', tenantId, outletId, session.role === 'OWN');
        const security = await q.all('SELECT id,actor_id,outlet_id,event,affected,at_ms FROM hub_security_audit WHERE (tenant_id=? AND outlet_id=?) OR (tenant_id IS NULL AND ? ) ORDER BY at_ms DESC,id DESC LIMIT 100', tenantId, outletId, session.role === 'OWN');
        return { identity, security };
      });
    },
    async record(event, actor = null) {
      await store.tx(null, async q => {
        const current = await profile(q);
        await securityEvent(q, now, event, current, actor);
      });
    },
    async invalidateRestartSessions() {
      await store.tx(null, async q => {
        const current = await profile(q);
        const result = await q.run('UPDATE auth_sessions SET revoked=1 WHERE revoked=0');
        await securityEvent(q, now, 'SESSIONS_REVOKED_ON_START', current, null, Number(result.changes));
      });
    },
  };
}
