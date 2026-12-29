// Execution C: One-click unified launcher (Local Hub + Production Web + auto-init + health-check + browser open).
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { initializeHub } from '../production-local-hub/store.mjs';
import { startHub } from '../production-local-hub/server.mjs';
import { startProductionWeb } from './server.mjs';

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
const positional = args.filter(a => !a.startsWith('--'));

const defaultDataDir = process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA || '', 'TAVORA-LocalHub-Private', 'Data')
  : join(process.env.HOME || '', '.tavora-local-hub', 'private', 'data');

const dataDir = resolve(positional[0] || defaultDataDir);
const hubPort = positional[1] !== undefined ? Number(positional[1]) : 4320;
const webPort = positional[2] !== undefined ? Number(positional[2]) : 4330;

async function main() {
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
    throw err;
  }

  let web;
  try {
    web = await startProductionWeb({
      hubUrl: hub.base,
      port: webPort,
      dataDir,
      firstRunBootstrapToken: firstRunToken,
    });
  } catch (err) {
    await hub.close();
    throw err;
  }

  // Wait for health readiness before opening browser.
  const healthRes = await fetch(`${web.base}/hub/api/v1/health`);
  if (!healthRes.ok) {
    await web.close();
    await hub.close();
    throw Error(`HUB_HEALTH_NOT_READY_${healthRes.status}`);
  }

  process.stdout.write(`TAVORA POS aktif di ${web.base}\n`);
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

main().catch(err => {
  process.stderr.write(`TAVORA gagal dijalankan: ${err.message}\n`);
  process.exit(1);
});
