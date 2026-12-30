param([Parameter(Mandatory=$true)][string]$PackageDirectory)
$ErrorActionPreference = 'Stop'
$stage = Join-Path (Resolve-Path -LiteralPath $PackageDirectory).Path 'portable-stage/install.ps1'
if (-not (Test-Path -LiteralPath $stage)) { throw 'Build installer first' }
$root = Join-Path $env:LOCALAPPDATA ('TAVORA-MS5-Installer-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
$app = Join-Path $root 'App'
function Install-Fixture($target) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $stage -InstallDir $target -NoShortcuts
    return $LASTEXITCODE
}
$code = Install-Fixture $app
if ($code[-1] -ne 0) { throw 'Clean install failed' }
$data = Join-Path "$app-Private" 'Data'
$store = (Join-Path $app 'apps/production-local-hub/store.mjs')
node --input-type=module -e "import {pathToFileURL} from 'node:url'; await (await import(pathToFileURL(process.argv[1]))).initializeHub(process.argv[2]);" $store $data
if ($LASTEXITCODE -ne 0) { throw 'Hub initialization failed' }
$db = Join-Path $data 'hub.sqlite'
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $db).Hash
$code = Install-Fixture $app
if ($code[-1] -ne 0 -or ((Get-FileHash -Algorithm SHA256 -LiteralPath $db).Hash -ne $hash)) { throw 'Upgrade failed or changed database' }
$bad = Join-Path $root 'InsecureApp'
New-Item -ItemType Directory -Path "$bad-Private" | Out-Null
$acl = (Get-Acl -LiteralPath "$bad-Private").Sddl
$code = Install-Fixture $bad
if ($code[-1] -eq 0 -or (Get-Acl -LiteralPath "$bad-Private").Sddl -ne $acl) { throw 'Insecure existing ACL was accepted or modified' }
Write-Host "Installer isolation, clean install, upgrade SHA-256, and inherited ACL rejection PASS. Synthetic fixture: $root"
