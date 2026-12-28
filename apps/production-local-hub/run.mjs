import { initializeHub, rotateBootstrap, readHubScope } from './store.mjs';
import { startHub } from './server.mjs';

const [command, dataDir, port, host, ...extra] = process.argv.slice(2);
try {
  if (!dataDir || extra.length || !['init','rotate-bootstrap','scope','start'].includes(command) || (command !== 'start' && (port || host))) throw Error('USAGE');
  if (command === 'scope') {
    process.stdout.write(JSON.stringify(readHubScope(dataDir)) + '\n');
  } else if (command === 'init' || command === 'rotate-bootstrap') {
    // Deliberate secret delivery only through a captured pipe; never console/log output.
    if (process.stdout.isTTY) throw Error('HUB_CAPTURE_BOOTSTRAP_OUTPUT_REQUIRED');
    const issue = command === 'init' ? initializeHub : rotateBootstrap;
    process.stdout.write(JSON.stringify(await issue(dataDir)) + '\n');
  } else {
    const hub = await startHub({ dataDir, port: port === undefined ? 4320 : Number(port), host });
    process.stdout.write(`Local Hub identity foundation listening at ${hub.base}; operational readiness false.\n`);
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      try { await hub.close(); }
      catch { process.stderr.write('HUB_SHUTDOWN_FAILED\n'); process.exitCode = 1; }
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
} catch (error) {
  const code = /^HUB_[A-Z0-9_]+$/.test(error.message ?? '') ? error.message : 'HUB_START_FAILED';
  process.stderr.write(code + '\n');
  if (error.message === 'USAGE') process.stderr.write('Usage: node run.mjs init|rotate-bootstrap|scope <absolute-data-dir> OR start <absolute-data-dir> [port] [host]\n');
  process.exitCode = 1;
}
