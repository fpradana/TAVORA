// Pure React Native fetch transport (zero Node-only imports). Enforces HTTPS in production & durable commandId retries.
export interface DeviceCredentials {
  deviceId: string;
  deviceSecret: string;
  kind: 'TERMINAL' | 'WAITER' | 'KDS';
  hubUrl: string;
  tenantId: string;
  outletId: string;
  hubFingerprintSha256?: string | null;
}

export class MobileTransportError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export interface MobileTransportOptions {
  hubUrl: string;
  isProduction: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const ROLE_CAPS: Record<string, Set<string>> = {
  CUSTOMER: new Set([]),
  WAIT: new Set(['tables', 'catalog', 'orders', 'order:send', 'order:serve', 'order:bill']),
  KIT: new Set(['kitchen']),
  CASH: new Set(['tables', 'catalog', 'orders', 'pay', 'shifts', 'receipts', 'print']),
  MGR: new Set(['tables', 'catalog', 'orders', 'approvals', 'shifts', 'inventory', 'reports', 'kitchen']),
  OWN: new Set(['*']),
};

export function createMobileTransport({ hubUrl, isProduction, fetchImpl = fetch, timeoutMs = 8000 }: MobileTransportOptions) {
  const cleanBase = hubUrl.replace(/\/+$/, '');
  if (isProduction && !cleanBase.startsWith('https://')) {
    throw new MobileTransportError('HTTPS_REQUIRED_IN_PRODUCTION', 0);
  }
  let token: string | null = null;
  let device: Pick<DeviceCredentials, 'deviceId' | 'deviceSecret'> | null = null;
  let role: string | null = null;

  function setSession(nextToken: string | null, nextRole: string | null, nextDevice: Pick<DeviceCredentials, 'deviceId' | 'deviceSecret'> | null) {
    token = nextToken;
    role = nextRole;
    device = nextDevice;
  }

  function assertAllowed(cap: string) {
    if (!role) throw new MobileTransportError('UNAUTHENTICATED', 401);
    const set = ROLE_CAPS[role];
    if (!set || (!set.has('*') && !set.has(cap))) throw new MobileTransportError('ROLE_FORBIDDEN', 403);
  }

  async function request<T>(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>, retries = 1): Promise<T> {
    const canRetry = method === 'GET' || (method === 'POST' && typeof body?.commandId === 'string');
    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= (canRetry ? retries : 0); attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const headers: Record<string, string> = {};
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (token) headers.Authorization = `Bearer ${token}`;
        if (device) {
          headers['X-Tavora-Device-Id'] = device.deviceId;
          headers['X-Tavora-Device-Secret'] = device.deviceSecret;
        }
        const res = await fetchImpl(`${cleanBase}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const code = typeof data.code === 'string' ? data.code : `HTTP_${res.status}`;
          throw new MobileTransportError(code, res.status);
        }
        return data as T;
      } catch (err) {
        if (err instanceof MobileTransportError) throw err;
        lastErr = new MobileTransportError('HUB_DISCONNECTED', 0);
        if (!canRetry || attempt === retries) throw lastErr;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr;
  }

  return { setSession, assertAllowed, request };
}
