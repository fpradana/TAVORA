// Execution C: Production React Native adapter bound to Production Local Hub contracts.
// Strictly excludes QA role switchers, synthetic fixtures, and auto-cash inputs from production builds.
import { createHubClient } from '../production-local-hub/client.mjs';

export function assertProductionBuild(env = process.env) {
  if (env.EXPO_PUBLIC_STANDALONE_QA === '1' || env.TAVORA_QA_AUTO_CASH === '1') {
    throw Error('PRODUCTION_QA_FLAG_FORBIDDEN');
  }
  return { qaSwitcherEnabled: false, autoCashEnabled: false, syntheticFixturesEnabled: false };
}

export function formatIdr(amount) {
  if (!Number.isSafeInteger(amount)) throw Error('INVALID_IDR_INTEGER');
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp${digits}`;
}

const ROLE_ENDPOINTS = {
  CUSTOMER: new Set(['catalog']), // Customer self-order is strictly isolated from staff hub endpoints.
  WAIT: new Set(['tables', 'catalog', 'orders', 'order:items', 'order:send-kitchen', 'order:serve', 'order:request-bill']),
  KIT: new Set(['kitchen:tickets', 'kitchen:start', 'kitchen:item-ready', 'kitchen:complete']),
  CASH: new Set(['tables', 'catalog', 'orders', 'order:pay', 'receipts', 'shifts:open', 'shifts:close', 'shifts:cash-movement', 'print-jobs']),
  MGR: new Set(['tables', 'catalog', 'orders', 'approvals', 'approvals:decide', 'shifts', 'inventory', 'reports', 'printers']),
  OWN: new Set(['*']),
};

export function createProductionMobileClient({
  baseUrl,
  tenantId,
  outletId,
  caPem = null,
  pinnedFingerprintSha256 = null,
  credentialStore,
  env = process.env,
}) {
  assertProductionBuild(env);
  if (!credentialStore || typeof credentialStore.getDevice !== 'function' || typeof credentialStore.saveDevice !== 'function') {
    throw Error('SECURE_CREDENTIAL_STORE_REQUIRED');
  }
  const client = createHubClient({ baseUrl, caPem, pinnedFingerprintSha256 });
  const prefix = `/api/v1/tenants/${tenantId}/outlets/${outletId}`;
  let currentRole = null;

  function assertRoleAllowed(capabilityKey) {
    if (!currentRole) throw Error('UNAUTHENTICATED');
    const set = ROLE_ENDPOINTS[currentRole];
    if (!set || (!set.has('*') && !set.has(capabilityKey))) throw Error('ROLE_ENDPOINT_FORBIDDEN');
  }

  return {
    async pairDevice(code) {
      const res = await client.post(`${prefix}/pairing/claim`, { code });
      if (res.status !== 201) throw Error(res.data?.code ?? 'PAIRING_FAILED');
      await credentialStore.saveDevice({
        deviceId: res.data.deviceId,
        deviceSecret: res.data.deviceSecret,
        kind: res.data.kind,
        hubFingerprintSha256: res.data.hubFingerprintSha256,
      });
      return res.data;
    },

    async login(username, password) {
      const dev = await credentialStore.getDevice();
      const body = dev ? { username, password, deviceId: dev.deviceId, deviceSecret: dev.deviceSecret } : { username, password };
      const res = await client.post(`${prefix}/login`, body);
      if (res.status !== 200) throw Error(res.data?.code ?? 'LOGIN_FAILED');
      currentRole = res.data.session?.role ?? null;
      client.setAuth(res.data.token, dev);
      return res.data;
    },

    async listTables() {
      assertRoleAllowed('tables');
      return client.get(`${prefix}/tables`);
    },

    async createOrder(payload) {
      assertRoleAllowed('orders');
      return client.post(`${prefix}/orders`, payload);
    },

    async sendToKitchen(orderId, commandId) {
      assertRoleAllowed('order:send-kitchen');
      return client.post(`${prefix}/orders/${orderId}/send-kitchen`, { commandId });
    },

    async listKitchenTickets(station = null) {
      assertRoleAllowed('kitchen:tickets');
      return client.get(`${prefix}/kitchen/tickets${station ? `?station=${encodeURIComponent(station)}` : ''}`);
    },

    async settlePayment(orderId, payload) {
      assertRoleAllowed('order:pay');
      return client.post(`${prefix}/orders/${orderId}/pay`, payload);
    },

    async readReport(kind) {
      assertRoleAllowed('reports');
      return client.get(`${prefix}/reports/${kind}`);
    },
  };
}
