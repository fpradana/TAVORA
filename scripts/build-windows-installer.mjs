// Priority 3: Real unsigned Windows self-extracting installer builder via built-in iexpress.exe.
// Preserves existing hub.sqlite data on upgrade; never embeds credentials; labels artifact UNSIGNED.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPortablePackage } from './package-portable-hub.mjs';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

const INSTALL_PS1 = `param(
  [string]$InstallDir = "$env:LOCALAPPDATA\\TAVORA-LocalHub",
  [switch]$NoShortcuts
)
$ErrorActionPreference = 'Stop'
$PrivateParent = "$InstallDir-Private"
$DataDir = Join-Path $PrivateParent 'Data'
Write-Host "Installing TAVORA V1 Local Hub (UNSIGNED) to $InstallDir ..."
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

# Non-destructive upgrade: copy app files only, NEVER touch $PrivateParent\\Data business database!
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
foreach ($item in @('apps','rc114','TAVORA-POS.cmd','start-hub.cmd','diagnose-hub.cmd','backup-hub.cmd','PORTABLE_MANIFEST.json')) {
  $p = Join-Path $src $item
  if (Test-Path $p) { Copy-Item -Path $p -Destination $InstallDir -Recurse -Force }
}

# Bind launcher wrapper to the exact installed sibling private data path.
$cmdBody = "@echo off" + [Environment]::NewLine +
  "where node >nul 2>nul || (echo Node.js 22+ diperlukan. Unduh dari https://nodejs.org & pause & exit /b 1)" + [Environment]::NewLine +
  'node "%~dp0apps\\production-web\\launch.mjs" "' + $DataDir + '" %*' + [Environment]::NewLine
Set-Content -Path (Join-Path $InstallDir 'TAVORA-POS.cmd') -Value $cmdBody -Encoding ASCII

# P0 ACL FIX: Create dedicated protected sibling private parent ($InstallDir-Private) outside install/repo root without ever touching %LOCALAPPDATA%.
# Store database inside $InstallDir-Private\\Data so both HUB_DATA_OUTSIDE_REPOSITORY_REQUIRED and HUB_PRIVATE_ACL_UNVERIFIED_INHERITANCE pass out of the box.
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
$trusted = @($sid.Value, 'S-1-5-18', 'S-1-5-32-544')
if (Test-Path -LiteralPath $PrivateParent) {
  $existing = Get-Item -LiteralPath $PrivateParent -Force
  if (-not $existing.PSIsContainer -or ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'HUB_PRIVATE_ACL_UNVERIFIED_REDIRECTED' }
  $acl = [IO.Directory]::GetAccessControl($PrivateParent)
  if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid.Value) { throw 'HUB_PRIVATE_ACL_UNVERIFIED_OWNER' }
  if (-not $acl.AreAccessRulesProtected) { throw 'HUB_PRIVATE_ACL_UNVERIFIED_INHERITANCE' }
  foreach ($r in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
    if ($r.AccessControlType -eq 'Allow' -and $r.IdentityReference.Value -notin $trusted) { throw 'HUB_PRIVATE_ACL_UNVERIFIED_PRINCIPAL' }
  }
} else {
  New-Item -ItemType Directory -Path $PrivateParent | Out-Null
  $acl = [IO.Directory]::GetAccessControl($PrivateParent)
  $acl.SetOwner($sid)
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($r in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) { $acl.RemoveAccessRuleAll($r) }
  foreach ($id in $trusted) {
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($id), 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
  }
  [IO.Directory]::SetAccessControl($PrivateParent, $acl)
}

if (-not $NoShortcuts) {
  try {
    $ws = New-Object -ComObject WScript.Shell
    $startMenu = Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs\\TAVORA POS'
    New-Item -ItemType Directory -Force -Path $startMenu | Out-Null
    foreach ($dir in @($startMenu, [Environment]::GetFolderPath('Desktop'))) {
      $sc = $ws.CreateShortcut((Join-Path $dir 'TAVORA POS.lnk'))
      $sc.TargetPath = Join-Path $InstallDir 'TAVORA-POS.cmd'
      $sc.WorkingDirectory = $InstallDir
      $sc.Save()
    }
  } catch {
    Write-Host "Shortcut creation skipped: $($_.Exception.Message)"
  }
}

$manifest = @{
  product = 'TAVORA V1 Local Hub'
  installerSigned = $false
  installDir = $InstallDir
  privateParent = $PrivateParent
  dataDir = $DataDir
  installedAt = (Get-Date).ToString('o')
  commercialGate = 'HOLD'
  productionGate = 'NO_GO'
} | ConvertTo-Json -Depth 3
Set-Content -Path (Join-Path $InstallDir 'INSTALL_MANIFEST.json') -Value $manifest -Encoding UTF8
Write-Host "TAVORA Local Hub installed. Private data path: $DataDir"
`;

export function buildWindowsInstaller(outDir) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  const stage = join(out, 'portable-stage');
  const portableManifest = buildPortablePackage(stage);
  writeFileSync(join(stage, 'install.ps1'), INSTALL_PS1, 'utf8');

  const zipPath = join(out, 'tavora-local-hub-payload.zip');
  if (existsSync(zipPath)) rmSync(zipPath, { force: true });

  // Package payload ZIP via Windows built-in .NET ZIP support or skip EXE on non-Windows.
  if (process.platform !== 'win32') {
    return { status: 'PORTABLE_ONLY_NON_WINDOWS', stage, portableManifest };
  }

  const psZip = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:TAVORA_ZIP_SOURCE,$env:TAVORA_ZIP_DEST)",
  ], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TAVORA_ZIP_SOURCE: stage, TAVORA_ZIP_DEST: zipPath } });
  if (psZip.status !== 0) throw Error(`ZIP_FAILED: ${psZip.stderr}`);

  const setupCmd = join(out, 'run-install.cmd');
  writeFileSync(
    setupCmd,
    '@echo off\r\nset "TAVORA_SETUP_PAYLOAD=%~dp0tavora-local-hub-payload.zip"\r\npowershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference=\'Stop\'; Add-Type -AssemblyName System.IO.Compression.FileSystem; $dir=Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString(\'N\')); [IO.Compression.ZipFile]::ExtractToDirectory($env:TAVORA_SETUP_PAYLOAD,$dir); & (Join-Path $dir \'install.ps1\')"\r\n',
    'utf8',
  );

  const exePath = join(out, 'TAVORA-LocalHub-Setup-Unsigned.exe');
  const sedPath = join(out, 'tavora-setup.sed');
  const sed = `[Version]
Class=IEXPRESS
SEDVersion=3
[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=0
HideExtractAnimation=1
UseLongFileName=1
InsideCompressed=0
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=
DisplayLicense=
FinishMessage=TAVORA Local Hub (UNSIGNED) installation complete.
TargetName=${exePath}
FriendlyName=TAVORA Local Hub Setup (Unsigned)
AppLaunched=cmd /c run-install.cmd
PostInstallCmd=<None>
AdminQuietInstCmd=cmd /c run-install.cmd
UserQuietInstCmd=cmd /c run-install.cmd
SourceFiles=SourceFiles
[Strings]
FILE0="tavora-local-hub-payload.zip"
FILE1="run-install.cmd"
[SourceFiles]
SourceFiles0=${out}\\
[SourceFiles0]
%FILE0%=
%FILE1%=
`;
  writeFileSync(sedPath, sed, 'utf8');

  const iex = spawnSync(join(process.env.SystemRoot, 'System32', 'iexpress.exe'), ['/N', '/Q', sedPath], {
    encoding: 'utf8',
    timeout: 60000,
    windowsHide: true,
  });
  if (iex.status !== 0 || !existsSync(exePath)) {
    throw Error(`IEXPRESS_FAILED (${iex.status}): ${iex.stderr || iex.stdout}`);
  }
  const exeBytes = readFileSync(exePath);
  const sha256 = createHash('sha256').update(exeBytes).digest('hex');
  const meta = {
    artifact: 'TAVORA-LocalHub-Setup-Unsigned.exe',
    signed: false,
    bytes: exeBytes.length,
    sha256,
    portableFileCount: portableManifest.fileCount,
    commercialGate: 'HOLD',
    productionGate: 'NO_GO',
  };
  writeFileSync(join(out, 'INSTALLER_CHECKSUM.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
  return { status: 'BUILT_UNSIGNED_INSTALLER', exePath, meta };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const target = process.argv[2] || join(repoRoot, 'dist', 'windows-installer');
  const res = buildWindowsInstaller(target);
  process.stdout.write(JSON.stringify(res, null, 2) + '\n');
}
