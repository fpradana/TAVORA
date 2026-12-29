// Execution D: Resilient production Local Hub HTTP/HTTPS client with TLS pinning & safe command retry.
import { createHash } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';

export class HubClientError extends Error {
  constructor(code, status = 0, detail = null) {
    super(code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export function createHubClient({ baseUrl, caPem = null, pinnedFingerprintSha256 = null, timeoutMs = 5000 } = {}) {
  const url = new URL(baseUrl);
  const isHttps = url.protocol === 'https:';
  let sessionToken = null;
  let deviceProof = null;

  function setAuth(token, device = null) {
    sessionToken = token;
    deviceProof = device;
  }

  function rawRequest(method, path, body = undefined, extraHeaders = {}) {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
      const headers = {
        Host: url.host,
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) } : {}),
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        ...(deviceProof ? { 'X-Tavora-Device-Id': deviceProof.deviceId, 'X-Tavora-Device-Secret': deviceProof.deviceSecret } : {}),
        ...extraHeaders,
      };
      const mod = isHttps ? https : http;
      const opts = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path,
        method,
        headers,
        timeout: timeoutMs,
        ...(isHttps ? {
          rejectUnauthorized: true,
          ...(caPem ? { ca: caPem } : {}),
          checkServerIdentity: (_host, cert) => {
            if (!pinnedFingerprintSha256) return undefined;
            const actual = createHash('sha256').update(cert.raw).digest('hex');
            if (actual !== pinnedFingerprintSha256) return new Error('TLS_PIN_MISMATCH');
            return undefined;
          },
        } : {}),
      };
      const req = mod.request(opts, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const contentType = res.headers['content-type'] || '';
          let data = null;
          if (contentType.includes('application/json') || !contentType.startsWith('image/')) {
            try { data = JSON.parse(buf.toString('utf8')); } catch {}
          }
          resolve({ status: res.statusCode ?? 0, data, rawBuffer: buf, contentType });
        });
      });
      req.on('timeout', () => { req.destroy(new HubClientError('HUB_TIMEOUT', 0)); });
      req.on('error', err => reject(new HubClientError(err.message === 'TLS_PIN_MISMATCH' ? 'TLS_PIN_MISMATCH' : 'HUB_UNREACHABLE', 0, err.message)));
      if (payload) req.write(payload);
      req.end();
    });
  }

  // Safe retry ONLY for GET or mutating POST with an explicit durable commandId (never creates competing local records).
  async function requestWithRetry(method, path, body, { retries = 2, retryDelayMs = 50 } = {}) {
    const canRetry = method === 'GET' || (method === 'POST' && body && typeof body.commandId === 'string');
    let lastErr = null;
    for (let attempt = 0; attempt <= (canRetry ? retries : 0); attempt++) {
      try {
        return await rawRequest(method, path, body);
      } catch (err) {
        lastErr = err;
        if (err.code === 'TLS_PIN_MISMATCH' || !canRetry || attempt === retries) throw err;
        await new Promise(r => setTimeout(r, retryDelayMs));
      }
    }
    throw lastErr;
  }

  return {
    setAuth,
    get: (path, opts) => requestWithRetry('GET', path, undefined, opts),
    post: (path, body, opts) => requestWithRetry('POST', path, body, opts),
  };
}
