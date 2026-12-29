// Execution B: Production Web BFF connecting browser UI strictly to authoritative Production Local Hub.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createHubClient } from '../production-local-hub/client.mjs';

const loopback = '127.0.0.1';
const assets = {
  '/': { type: 'text/html; charset=utf-8', body: readFileSync(new URL('./index.html', import.meta.url), 'utf8') },
  '/style.css': { type: 'text/css; charset=utf-8', body: readFileSync(new URL('./style.css', import.meta.url), 'utf8') },
  '/app.js': { type: 'application/javascript; charset=utf-8', body: readFileSync(new URL('./app.js', import.meta.url), 'utf8') },
};

export async function startProductionWeb({ hubUrl, caPem = null, pinnedFingerprintSha256 = null, port = 4330 } = {}) {
  if (!hubUrl) throw Error('WEB_HUB_URL_REQUIRED');
  const client = createHubClient({ baseUrl: hubUrl, caPem, pinnedFingerprintSha256 });

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${loopback}:${port}`);
      if (req.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
        const asset = assets[url.pathname];
        res.writeHead(200, { 'Content-Type': asset.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(asset.body);
        return;
      }
      if (url.pathname.startsWith('/hub/api/v1/')) {
        const hubPath = url.pathname.slice(4) + url.search;
        const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
        const devId = req.headers['x-tavora-device-id'];
        const devSec = req.headers['x-tavora-device-secret'];
        client.setAuth(token, devId && devSec ? { deviceId: String(devId), deviceSecret: String(devSec) } : null);

        let body;
        if (req.method === 'POST') {
          const chunks = [];
          for await (const c of req) chunks.push(c);
          body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
        }
        const upstream = req.method === 'GET' ? await client.get(hubPath) : await client.post(hubPath, body);
        res.writeHead(upstream.status || 502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(upstream.data ?? { code: 'HUB_BAD_GATEWAY' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ code: 'NOT_FOUND' }));
    } catch (err) {
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ code: err.code || 'HUB_UNREACHABLE' }));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, loopback, () => { server.off('error', reject); resolve(); });
  });
  const addr = server.address();
  return {
    base: `http://${loopback}:${addr.port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}
