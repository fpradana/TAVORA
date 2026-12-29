import { initializeHub, rotateBootstrap, readHubScope, openHubStore } from './store.mjs';
import { startHub } from './server.mjs';
import { createEncryptedBackup, preflightRestore, restoreToIsolatedDirectory } from './backup.mjs';
import { readFileSync } from 'node:fs';

const [command, arg1, arg2, arg3, ...extra] = process.argv.slice(2);
const commands = ['init', 'rotate-bootstrap', 'scope', 'start', 'backup', 'restore-preflight', 'restore', 'diagnose'];

function readPassphrase() {
  const envPass = process.env.TAVORA_BACKUP_PASSPHRASE;
  if (typeof envPass === 'string' && envPass.length >= 12) return envPass;
  throw Error('HUB_BACKUP_PASSPHRASE_ENV_REQUIRED');
}

try {
  if (!arg1 || extra.length || !commands.includes(command)) throw Error('USAGE');
  if (command === 'scope') {
    if (arg2 || arg3) throw Error('USAGE');
    process.stdout.write(JSON.stringify(readHubScope(arg1)) + '\n');
  } else if (command === 'init' || command === 'rotate-bootstrap') {
    if (arg2 || arg3) throw Error('USAGE');
    // Deliberate secret delivery only through a captured pipe; never console/log output.
    if (process.stdout.isTTY) throw Error('HUB_CAPTURE_BOOTSTRAP_OUTPUT_REQUIRED');
    const issue = command === 'init' ? initializeHub : rotateBootstrap;
    process.stdout.write(JSON.stringify(await issue(arg1)) + '\n');
  } else if (command === 'backup') {
    if (!arg2 || arg3) throw Error('USAGE');
    const res = await createEncryptedBackup(arg1, arg2, readPassphrase());
    process.stdout.write(JSON.stringify(res) + '\n');
  } else if (command === 'restore-preflight') {
    if (arg2 || arg3) throw Error('USAGE');
    const { manifest } = preflightRestore(arg1, readPassphrase());
    process.stdout.write(JSON.stringify({ status: 'PREFLIGHT_OK', manifest }) + '\n');
  } else if (command === 'restore') {
    if (!arg2 || arg3) throw Error('USAGE');
    const res = await restoreToIsolatedDirectory(arg1, arg2, readPassphrase());
    process.stdout.write(JSON.stringify(res) + '\n');
  } else if (command === 'diagnose') {
    if (arg2 || arg3) throw Error('USAGE');
    const scope = readHubScope(arg1);
    const store = openHubStore(arg1);
    try {
      const schemaVersion = await store.tx(null, async q => (await q.get('PRAGMA user_version')).user_version);
      process.stdout.write(JSON.stringify({ status: 'OK', node: process.versions.node, schemaVersion, scope }) + '\n');
    } finally {
      await store.close();
    }
  } else {
    const port = arg2 === undefined ? 4320 : Number(arg2);
    const host = arg3;
    const tlsKey = process.env.TAVORA_TLS_KEY_FILE;
    const tlsCert = process.env.TAVORA_TLS_CERT_FILE;
    const tls = tlsKey && tlsCert ? { keyPem: readFileSync(tlsKey, 'utf8'), certPem: readFileSync(tlsCert, 'utf8') } : null;
    // Production CLI never enables synthetic policy activation.
    const hub = await startHub({ dataDir: arg1, port, host, lan: Boolean(tls), tls, allowSyntheticPolicyActivation: false });
    process.stdout.write(`Local Hub listening at ${hub.base}; transport=${tls ? 'LAN_TLS' : 'LOOPBACK_ONLY'}.\n`);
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
  const code = /^(HUB_|BACKUP_|RESTORE_)[A-Z0-9_]+$/.test(error.message ?? '') ? error.message : 'HUB_START_FAILED';
  process.stderr.write(code + '\n');
  if (error.message === 'USAGE') {
    process.stderr.write('Usage: node run.mjs init|rotate-bootstrap|scope|diagnose <dir> | start <dir> [port] [host] | backup <dir> <file> | restore-preflight <file> | restore <file> <empty-dir>\n');
  }
  process.exitCode = 1;
}
