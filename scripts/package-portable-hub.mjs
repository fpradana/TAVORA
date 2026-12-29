// Execution D/G: Deterministic portable Windows/Linux Local Hub + Web BFF packager (zero embedded secrets).
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function walkFiles(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

export function buildPortablePackage(outputDir) {
  const out = resolve(outputDir);
  if (out === repoRoot) throw Error('INVALID_OUTPUT_DIR');
  if (existsSync(out)) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const copyList = [
    ['apps/production-local-hub', 'apps/production-local-hub'],
    ['apps/production-web', 'apps/production-web'],
    ['apps/production-mobile-adapter', 'apps/production-mobile-adapter'],
    ['rc114/app/packages/auth-core', 'rc114/app/packages/auth-core'],
    ['rc114/app/packages/catalog-core', 'rc114/app/packages/catalog-core'],
    ['rc114/app/apps/unified-lab/customer.css', 'rc114/app/apps/unified-lab/customer.css'],
    ['rc114/app/apps/unified-lab/menu-images', 'rc114/app/apps/unified-lab/menu-images'],
    ['rc114/app/scripts/image-studio.py', 'rc114/app/scripts/image-studio.py'],
    ['rc114/app/apps/ops-lab/style.css', 'rc114/app/apps/ops-lab/style.css'],
    ['rc114/app/apps/owner-lab/style.css', 'rc114/app/apps/owner-lab/style.css'],
  ];

  for (const [srcRel, dstRel] of copyList) {
    cpSync(join(repoRoot, srcRel), join(out, dstRel), {
      recursive: true,
      filter: src => !src.includes('tests') && !src.endsWith('.sqlite') && !src.endsWith('.lock'),
    });
  }

  // Windows operator helper scripts (no hardcoded credentials; dedicated protected Private\Data path).
  writeFileSync(
    join(out, 'TAVORA-POS.cmd'),
    '@echo off\r\nwhere node >nul 2>nul || (echo Node.js 22+ diperlukan. Unduh dari https://nodejs.org & pause & exit /b 1)\r\nnode "%~dp0apps\\production-web\\launch.mjs" "%LOCALAPPDATA%\\TAVORA-LocalHub-Private\\Data" %*\r\n',
    'utf8',
  );
  writeFileSync(
    join(out, 'start-hub.cmd'),
    '@echo off\r\nset DATA=%~1\r\nif "%DATA%"=="" set DATA=%LOCALAPPDATA%\\TAVORA-LocalHub-Private\\Data\r\nnode "%~dp0apps\\production-local-hub\\run.mjs" start "%DATA%" %2 %3\r\n',
    'utf8',
  );
  writeFileSync(
    join(out, 'diagnose-hub.cmd'),
    '@echo off\r\nset DATA=%~1\r\nif "%DATA%"=="" set DATA=%LOCALAPPDATA%\\TAVORA-LocalHub-Private\\Data\r\nnode "%~dp0apps\\production-local-hub\\run.mjs" diagnose "%DATA%"\r\n',
    'utf8',
  );
  writeFileSync(
    join(out, 'backup-hub.cmd'),
    '@echo off\r\nIF "%~1"=="" (echo Set TAVORA_BACKUP_PASSPHRASE env var. Usage: backup-hub.cmd ^<backup-file^> [data-dir] & exit /b 1)\r\nset DATA=%~2\r\nif "%DATA%"=="" set DATA=%LOCALAPPDATA%\\TAVORA-LocalHub-Private\\Data\r\nnode "%~dp0apps\\production-local-hub\\run.mjs" backup "%DATA%" "%~1"\r\n',
    'utf8',
  );

  const files = walkFiles(out);
  const checksums = {};
  for (const f of files) {
    const rel = relative(out, f).replaceAll('\\', '/');
    const raw = readFileSync(f);
    checksums[rel] = { bytes: raw.length, sha256: createHash('sha256').update(raw).digest('hex') };
  }

  const manifest = {
    kind: 'TAVORA_V1_PORTABLE_PACKAGE',
    installerType: 'PORTABLE_ONLY_NO_MSI',
    nodeRequired: '>=22.13.0',
    commercialGate: 'HOLD',
    productionGate: 'NO_GO',
    fileCount: Object.keys(checksums).length,
    files: checksums,
  };
  writeFileSync(join(out, 'PORTABLE_MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const target = process.argv[2];
  if (!target) {
    process.stderr.write('Usage: node scripts/package-portable-hub.mjs <output-dir>\n');
    process.exit(1);
  }
  const m = buildPortablePackage(target);
  process.stdout.write(JSON.stringify({ status: 'PACKAGED', fileCount: m.fileCount, installerType: m.installerType }) + '\n');
}
