// Phase F: One-click unified launcher with automatic existing-DB discovery, ambiguity fail-closed guard,
// authoritative scope recovery from hub.sqlite (zero manual web-scope.json), health check, and graceful shutdown.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { initializeHub } from '../production-local-hub/store.mjs';
import { startHub } from '../production-local-hub/server.mjs';
import { startProductionWeb } from './server.mjs';

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
let explicitDataDir = null;
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--data-dir' && args[i + 1]) {
    explicitDataDir = args[++i];
  } else if (!args[i].startsWith('--')) {
    positional.push(args[i]);
  }
}

export function resolveDataDirectory(explicitArg, env = process.env, platform = process.platform) {
  if (explicitArg) return { dataDir: resolve(explicitArg), detectedExisting: existsSync(join(resolve(explicitArg), 'hub.sqlite')) };

  const defaultDataDir = platform === 'win32'
    ? join(env.LOCALAPPDATA || '', 'TAVORA-LocalHub-Private', 'Data')
    : join(env.HOME || '', '.tavora-local-hub', 'private', 'data');

  const candidates = platform === 'win32'
    ? [
        defaultDataDir,
        join(env.LOCALAPPDATA || '', 'TAVORA-QA-Private', 'Data'),
        join(env.LOCALAPPDATA || '', 'TAVORA-LocalHub', 'Private', 'Data'),
        join(env.LOCALAPPDATA || '', 'TAVORA-LocalHub-Data'),
      ]
    : [defaultDataDir];

  const found = [...new Set(candidates.map(p => resolve(p)))].filter(dir => existsSync(join(dir, 'hub.sqlite')));
  if (found.length > 1) {
    const err = new Error(`MULTIPLE_DATABASES_DETECTED:\n${found.map((p, i) => `  ${i + 1}. ${p}`).join('\n')}\nJalankan ulang dengan --data-dir "<path>" untuk memilih database yang tepat.`);
    err.code = 'MULTIPLE_DATABASES_DETECTED';
    err.candidates = found;
    throw err;
  }
  if (found.length === 1) {
    return { dataDir: found[0], detectedExisting: true };
  }
  return { dataDir: resolve(defaultDataDir), detectedExisting: false };
}

async function main() {
  const { dataDir, detectedExisting } = resolveDataDirectory(explicitDataDir || positional[0]);
  const hubPort = positional[1] !== undefined ? Number(positional[1]) : 4320;
  const webPort = positional[2] !== undefined ? Number(positional[2]) : 4330;

  let firstRunToken = null;
  if (!existsSync(join(dataDir, 'hub.sqlite'))) {
    // First-run auto-initialization: bootstrap token stays strictly in memory (never logged or written to disk).
    const boot = await initializeHub(dataDir);
    firstRunToken = boot.token;
  }

  let hub;
  try {
    hub = await startHub({ dataDir, port: hubPort });
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      process.stderr.write(`Port ${hubPort} sedang digunakan. Tutup aplikasi lain atau pilih port berbeda.\n`);
      process.exit(1);
    }
    if (err.message === 'HUB_ALREADY_RUNNING_OR_STALE_LOCK') {
      process.stderr.write(`Local Hub sedang berjalan atau ditemukan lock tersisa di ${join(dataDir, 'HUB_RUNNING.lock')}. Pastikan tidak ada proses TAVORA lain sebelum menghapus lock.\n`);
      process.exit(1);
    }
    throw err;
  }

  // Authoritative scope recovery directly from hub.sqlite (eliminates OUTLET_SCOPE_REQUIRED & manual web-scope.json).
  const initialScope = await hub.getScope();

  let web;
  try {
    web = await startProductionWeb({
      hubUrl: hub.base,
      port: webPort,
      dataDir,
      firstRunBootstrapToken: firstRunToken,
      initialScope: initialScope.identityReady ? initialScope : null,
      resolveScope: () => hub.getScope(),
    });
  } catch (err) {
    await hub.close();
    throw err;
  }

  const healthRes = await fetch(`${web.base}/hub/api/v1/health`);
  if (!healthRes.ok) {
    await web.close();
    await hub.close();
    throw Error(`HUB_HEALTH_NOT_READY_${healthRes.status}`);
  }

  process.stdout.write(`TAVORA POS aktif di ${web.base}${detectedExisting ? ` (DB: ${dataDir})` : ''}\n`);
  if (!noOpen && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', web.base], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    await web.close().catch(() => {});
    await hub.close().catch(() => {});
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  if (!process.stdin.isTTY) {
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => {
      if (String(chunk).trim().toLowerCase() === 'stop') void shutdown();
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  main().catch(err => {
    process.stderr.write(`TAVORA gagal dijalankan: ${err.message}\n`);
    process.exit(1);
  });
}
