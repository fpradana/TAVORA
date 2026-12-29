// Execution A/C/D: Production Web BFF serving original RC114 food assets, guided onboarding, and per-request auth isolation.
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHubClient } from '../production-local-hub/client.mjs';

const loopback = '127.0.0.1';
const maxBody = 16384;
const menuImagesDir = fileURLToPath(new URL('../../rc114/app/apps/unified-lab/menu-images/', import.meta.url));
const allowedMedia = new Set([
  'banana.webp', 'coffee.webp', 'geprek.webp', 'noodles.webp', 'orange.webp', 'rice.webp', 'satay.webp', 'tea.webp',
  'drink-placeholder.svg', 'food-placeholder.svg', 'generic-placeholder.svg',
]);
const mediaTypes = { '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const assets = {
  '/': { type: 'text/html; charset=utf-8', body: readFileSync(new URL('./index.html', import.meta.url), 'utf8') },
  '/style.css': { type: 'text/css; charset=utf-8', body: readFileSync(new URL('./style.css', import.meta.url), 'utf8') },
  '/app.js': { type: 'application/javascript; charset=utf-8', body: readFileSync(new URL('./app.js', import.meta.url), 'utf8') },
  '/image-studio-client.js': { type: 'application/javascript; charset=utf-8', body: readFileSync(new URL('./image-studio-client.js', import.meta.url), 'utf8') },
};

const secHeaders = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};

async function readJsonBody(req, limit = maxBody) {
  let total = 0;
  const chunks = [];
  for await (const c of req) {
    total += c.length;
    if (total > limit) {
      const err = new Error('BODY_TOO_LARGE');
      err.status = 413;
      throw err;
    }
    chunks.push(c);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
}

export async function startProductionWeb({
  hubUrl,
  caPem = null,
  pinnedFingerprintSha256 = null,
  port = 4330,
  dataDir = null,
  firstRunBootstrapToken = null,
  initialScope = null,
  resolveScope = null,
} = {}) {
  if (!hubUrl) throw Error('WEB_HUB_URL_REQUIRED');
  let boundPort = port;
  let pendingBootToken = firstRunBootstrapToken;
  const scopeFile = dataDir ? join(dirname(dataDir), 'web-scope.json') : null;
  let knownScope = initialScope?.tenantId && initialScope?.outletId
    ? { tenantId: initialScope.tenantId, outletId: initialScope.outletId }
    : null;
  if (!knownScope && scopeFile && existsSync(scopeFile)) {
    try {
      const parsed = JSON.parse(readFileSync(scopeFile, 'utf8'));
      if (parsed?.tenantId && parsed?.outletId) knownScope = { tenantId: parsed.tenantId, outletId: parsed.outletId };
    } catch {}
  }
  const persistScope = scope => {
    knownScope = scope;
    if (scopeFile) {
      try { writeFileSync(scopeFile, JSON.stringify(scope), 'utf8'); } catch {}
    }
  };
  const ensureScope = async () => {
    if (resolveScope) {
      try {
        const live = await resolveScope();
        if (live?.identityReady && live.tenantId && live.outletId) {
          if (!knownScope || knownScope.tenantId !== live.tenantId || knownScope.outletId !== live.outletId) {
            persistScope({ tenantId: live.tenantId, outletId: live.outletId });
          }
          return knownScope;
        }
      } catch {}
    }
    return knownScope;
  };

  const makeClient = () => createHubClient({ baseUrl: hubUrl, caPem, pinnedFingerprintSha256 });

  const server = createServer(async (req, res) => {
    const send = (status, body, type = 'application/json; charset=utf-8') => {
      res.writeHead(status, { ...secHeaders, 'Content-Type': type });
      res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    try {
      const hostHdr = req.headers.host;
      if (hostHdr !== `${loopback}:${boundPort}`) return send(403, { code: 'HOST_DENIED' });
      const origin = req.headers.origin;
      if (origin && origin !== `http://${loopback}:${boundPort}`) return send(403, { code: 'CSRF_ORIGIN_DENIED' });

      const url = new URL(req.url ?? '/', `http://${loopback}:${boundPort}`);

      if (req.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
        const asset = assets[url.pathname];
        return send(200, asset.body, asset.type);
      }

      // Serve original RC114 offline food photography (read-only allowlist).
      if (req.method === 'GET' && url.pathname.startsWith('/assets/menu/')) {
        const file = url.pathname.slice('/assets/menu/'.length);
        if (!allowedMedia.has(file)) return send(404, { code: 'NOT_FOUND' });
        const full = join(menuImagesDir, file);
        if (!existsSync(full)) return send(404, { code: 'NOT_FOUND' });
        return send(200, readFileSync(full), mediaTypes[extname(file)] || 'application/octet-stream');
      }

      // Friendly context endpoint: never exposes bootstrap token or internal transport jargon.
      if (req.method === 'GET' && url.pathname === '/app/context') {
        const h = await makeClient().get('/api/v1/health');
        const resolved = await ensureScope();
        return send(200, {
          online: h.status === 200,
          bootstrapped: Boolean(h.data?.identityReady),
          hasGuidedBootstrap: Boolean(pendingBootToken),
          hasScope: Boolean(resolved),
        });
      }

      // Guided first-run onboarding: injects in-memory bootstrap token server-side & auto-logs in Owner.
      if (req.method === 'POST' && url.pathname === '/app/onboard') {
        const body = await readJsonBody(req);
        const token = pendingBootToken || (typeof body.token === 'string' ? body.token.trim() : '');
        if (!token) return send(400, { code: 'BOOTSTRAP_TOKEN_REQUIRED' });
        const client = makeClient();
        const bootRes = await client.post('/api/v1/bootstrap', {
          token,
          name: body.name,
          outletName: body.outletName,
          displayName: body.displayName || body.username,
          username: body.username,
          password: body.password,
          timezone: body.timezone || 'Asia/Jakarta',
          mode: body.mode || 'FULL',
        });
        if (bootRes.status !== 201) return send(bootRes.status, bootRes.data);
        pendingBootToken = null;
        persistScope({ tenantId: bootRes.data.tenantId, outletId: bootRes.data.outletId });
        const loginRes = await client.post(`/api/v1/tenants/${knownScope.tenantId}/outlets/${knownScope.outletId}/login`, {
          username: body.username,
          password: body.password,
        });
        if (loginRes.status !== 200) return send(201, { bootstrapped: true, scope: knownScope, autoLogin: false });
        return send(201, { bootstrapped: true, scope: knownScope, autoLogin: true, token: loginRes.data.token, session: loginRes.data.session });
      }

      // Friendly login: resolves scope automatically from hub.sqlite (no UUID fields or manual web-scope.json required).
      if (req.method === 'POST' && url.pathname === '/app/login') {
        const body = await readJsonBody(req);
        const resolved = await ensureScope();
        const tId = resolved?.tenantId || body.tenantId;
        const oId = resolved?.outletId || body.outletId;
        if (!tId || !oId) return send(400, { code: 'OUTLET_SCOPE_REQUIRED' });
        const loginBody = { username: body.username, password: body.password };
        if (body.deviceId && body.deviceSecret) {
          loginBody.deviceId = body.deviceId;
          loginBody.deviceSecret = body.deviceSecret;
        }
        const r = await makeClient().post(`/api/v1/tenants/${tId}/outlets/${oId}/login`, loginBody);
        if (r.status === 200) knownScope = { tenantId: tId, outletId: oId };
        return send(r.status, r.status === 200 ? { ...r.data, scope: knownScope } : r.data);
      }

      // Scoped authoritative Hub proxy (auto-resolves scope from hub.sqlite for /hub/scoped/* & supports binary media).
      if (url.pathname.startsWith('/hub/scoped/') || url.pathname.startsWith('/hub/api/v1/')) {
        const client = makeClient();
        let hubPath;
        let tail = '';
        if (url.pathname.startsWith('/hub/scoped/')) {
          const resolved = await ensureScope();
          if (!resolved) return send(400, { code: 'OUTLET_SCOPE_REQUIRED' });
          tail = url.pathname.slice('/hub/scoped/'.length);
          hubPath = `/api/v1/tenants/${resolved.tenantId}/outlets/${resolved.outletId}/${tail}${url.search}`;
        } else {
          hubPath = url.pathname.slice(4) + url.search;
        }
        const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
        const devId = req.headers['x-tavora-device-id'];
        const devSec = req.headers['x-tavora-device-secret'];
        client.setAuth(token, devId && devSec ? { deviceId: String(devId), deviceSecret: String(devSec) } : null);
        const limit = (tail === 'media/upload' || hubPath.includes('/media/upload'))
          ? 12 * 1024 * 1024
          : (tail.startsWith('catalog') || hubPath.includes('/catalog'))
            ? 262144
            : maxBody;
        const body = req.method === 'POST' ? await readJsonBody(req, limit) : undefined;
        const upstream = req.method === 'GET' ? await client.get(hubPath) : await client.post(hubPath, body);
        if (upstream.contentType && upstream.contentType.startsWith('image/') && upstream.rawBuffer) {
          return send(upstream.status || 200, upstream.rawBuffer, upstream.contentType);
        }
        return send(upstream.status || 502, upstream.data ?? { code: 'HUB_BAD_GATEWAY' });
      }

      return send(404, { code: 'NOT_FOUND' });
    } catch (err) {
      return send(err.status || 503, { code: err.code || err.message || 'HUB_UNREACHABLE' });
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, loopback, () => { server.off('error', reject); resolve(); });
  });
  boundPort = server.address().port;
  return {
    base: `http://${loopback}:${boundPort}`,
    setScope(scope) { knownScope = scope; },
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
