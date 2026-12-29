// Execution B (hardened): Per-request auth isolation, strict CSP, CSRF/Host guard, live proxy to Local Hub.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createHubClient } from '../production-local-hub/client.mjs';

const loopback = '127.0.0.1';
const maxBody = 16384;
const assets = {
  '/': { type: 'text/html; charset=utf-8', body: readFileSync(new URL('./index.html', import.meta.url), 'utf8') },
  '/style.css': { type: 'text/css; charset=utf-8', body: readFileSync(new URL('./style.css', import.meta.url), 'utf8') },
  '/app.js': { type: 'application/javascript; charset=utf-8', body: readFileSync(new URL('./app.js', import.meta.url), 'utf8') },
};

const secHeaders = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};

export async function startProductionWeb({ hubUrl, caPem = null, pinnedFingerprintSha256 = null, port = 4330 } = {}) {
  if (!hubUrl) throw Error('WEB_HUB_URL_REQUIRED');
  let boundPort = port;

  const server = createServer(async (req, res) => {
    try {
      const hostHdr = req.headers.host;
      if (hostHdr !== `${loopback}:${boundPort}`) {
        res.writeHead(403, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ code: 'HOST_DENIED' }));
        return;
      }
      const origin = req.headers.origin;
      if (origin && origin !== `http://${loopback}:${boundPort}`) {
        res.writeHead(403, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ code: 'CSRF_ORIGIN_DENIED' }));
        return;
      }

      const url = new URL(req.url ?? '/', `http://${loopback}:${boundPort}`);
      if (req.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
        const asset = assets[url.pathname];
        res.writeHead(200, { ...secHeaders, 'Content-Type': asset.type });
        res.end(asset.body);
        return;
      }
      if (url.pathname.startsWith('/hub/api/v1/')) {
        // Per-request client instance prevents concurrent cross-session credential leakage.
        const client = createHubClient({ baseUrl: hubUrl, caPem, pinnedFingerprintSha256 });
        const hubPath = url.pathname.slice(4) + url.search;
        const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
        const devId = req.headers['x-tavora-device-id'];
        const devSec = req.headers['x-tavora-device-secret'];
        client.setAuth(token, devId && devSec ? { deviceId: String(devId), deviceSecret: String(devSec) } : null);

        let body;
        if (req.method === 'POST') {
          let total = 0;
          const chunks = [];
          for await (const c of req) {
            total += c.length;
            if (total > maxBody) {
              res.writeHead(413, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ code: 'BODY_TOO_LARGE' }));
              return;
            }
            chunks.push(c);
          }
          body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
        }
        const upstream = req.method === 'GET' ? await client.get(hubPath) : await client.post(hubPath, body);
        res.writeHead(upstream.status || 502, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(upstream.data ?? { code: 'HUB_BAD_GATEWAY' }));
        return;
      }
      res.writeHead(404, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: 'NOT_FOUND' }));
    } catch (err) {
      res.writeHead(503, { ...secHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: err.code || 'HUB_UNREACHABLE' }));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, loopback, () => { server.off('error', reject); resolve(); });
  });
  boundPort = server.address().port;
  return {
    base: `http://${loopback}:${boundPort}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
