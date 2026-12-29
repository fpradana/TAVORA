import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMobileTransport } from '../src/transport.ts';
import { formatIdr } from '../src/tokens.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const appConfig = require('../app.config.js');
const { buildNetworkSecurityConfigXml } = require('../plugins/with-native-tls-pinning.cjs');

test('Priority 1: production-mobile runtime has zero Node-only imports', () => {
  for (const dir of ['src', 'app']) {
    for (const f of readdirSync(join(root, dir))) {
      const text = readFileSync(join(root, dir, f), 'utf8');
      assert(!/from\s+['"]node:/.test(text), `Node-only import found in ${dir}/${f}`);
    }
  }
});

test('Priority 1: app.config.js enforces strict production vs QA profiles and native TLS pinning XML', () => {
  const prev = { ...process.env };
  try {
    process.env.TAVORA_BUILD_PROFILE = 'production';
    delete process.env.EXPO_PUBLIC_STANDALONE_QA;
    delete process.env.TAVORA_QA_AUTO_CASH;
    process.env.EXPO_PUBLIC_HUB_URL = 'https://192.168.1.10:4320';
    const prod = appConfig().expo;
    assert.equal(prod.android.package, 'id.tavora.pos');
    assert.equal(prod.android.allowBackup, false);
    assert.equal(prod.android.usesCleartextTraffic, false);

    process.env.EXPO_PUBLIC_STANDALONE_QA = '1';
    assert.throws(() => appConfig(), /QA_FLAGS_FORBIDDEN_IN_PRODUCTION_MOBILE/);
    delete process.env.EXPO_PUBLIC_STANDALONE_QA;

    process.env.EXPO_PUBLIC_HUB_URL = 'http://192.168.1.10:4320';
    assert.throws(() => appConfig(), /CLEARTEXT_HUB_URL_FORBIDDEN_IN_PRODUCTION/);

    process.env.TAVORA_BUILD_PROFILE = 'qa';
    const qa = appConfig().expo;
    assert.equal(qa.android.package, 'id.tavora.pos.qa');

    const xml = buildNetworkSecurityConfigXml({ isProd: true, hubHost: '192.168.1.10', pinSha256Base64: 'TESTPINBASE64==' });
    assert(xml.includes('cleartextTrafficPermitted="false"'));
    assert(xml.includes('<pin digest="SHA-256">TESTPINBASE64==</pin>'));
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in prev)) delete process.env[k];
    Object.assign(process.env, prev);
  }
});

test('Priority 1: RN transport enforces HTTPS in production, role isolation, retry & integer IDR', async () => {
  assert.throws(() => createMobileTransport({ hubUrl: 'http://192.168.1.10:4320', isProduction: true }), /HTTPS_REQUIRED_IN_PRODUCTION/);
  assert.equal(formatIdr(63525), 'Rp63.525');

  let calls = 0;
  const flakyFetch = async () => {
    calls++;
    if (calls === 1) throw new Error('network down');
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const t = createMobileTransport({ hubUrl: 'https://192.168.1.10:4320', isProduction: true, fetchImpl: flakyFetch });
  t.setSession('a'.repeat(64), 'WAIT', null);
  assert.throws(() => t.assertAllowed('reports'), /ROLE_FORBIDDEN/);
  t.assertAllowed('orders');
  const res = await t.request('POST', '/api/v1/test', { commandId: 'cmd-1' });
  assert.deepEqual(res, { ok: true });
  assert.equal(calls, 2);
});
