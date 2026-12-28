import { spawnSync } from 'node:child_process';
import { isAbsolute, join } from 'node:path';

const prefix = 'HUB_PRIVATE_ACL_UNVERIFIED';
const header = `$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
$paths=([Console]::In.ReadToEnd()).Split([char]10)
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().User
`;
function run(script, paths) {
  const windows = process.env.SystemRoot;
  if (!windows || !isAbsolute(windows)) throw Error(`${prefix}_TOOL`);
  const result = spawnSync(join(windows,'System32','WindowsPowerShell','v1.0','powershell.exe'), ['-NoProfile','-NonInteractive','-Command',header+script], {
    input: paths.join('\n'), encoding:'utf8', windowsHide:true, timeout:10_000,
  });
  if (result.status !== 0 || result.error) throw Error(`${prefix}_TOOL`);
  return result.stdout;
}

// The process identity must own every object. The trusted ACL principals remain unchanged.
export function validateWindowsAcl(identity, entries) {
  if (typeof identity !== 'string' || !/^S-1-\d+(?:-\d+)+$/.test(identity) || !Array.isArray(entries) || !entries.length) throw Error(`${prefix}_METADATA`);
  const allowed = new Set([identity,'S-1-5-18','S-1-5-32-544']);
  for (const [index, entry] of entries.entries()) {
    if (entry?.fixed !== true) throw Error(`${prefix}_DRIVE`);
    if (entry.owner !== identity) throw Error(`${prefix}_OWNER`);
    if (index === 0 && entry.protected !== true) throw Error(`${prefix}_INHERITANCE`);
    if (!Array.isArray(entry.allow) || entry.allow.some(sid => !allowed.has(sid))) throw Error(`${prefix}_PRINCIPAL`);
  }
}

export function privateWindowsPaths(paths) {
  const raw = run(`
$entries=@(foreach($path in $paths){
 $fixed=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($path)).DriveType -eq 'Fixed'
 if([IO.Directory]::Exists($path)){$acl=[IO.Directory]::GetAccessControl($path)}else{$acl=[IO.File]::GetAccessControl($path)}
 $allow=@(foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){if($rule.AccessControlType -eq 'Allow'){$rule.IdentityReference.Value}})
 @{fixed=$fixed;owner=$acl.GetOwner([Security.Principal.SecurityIdentifier]).Value;protected=$acl.AreAccessRulesProtected;allow=$allow}
})
@{identity=$identity.Value;entries=$entries}|ConvertTo-Json -Depth 5 -Compress`, paths);
  let metadata;
  try { metadata=JSON.parse(raw); } catch { throw Error(`${prefix}_METADATA`); }
  if (metadata.entries?.length !== paths.length) throw Error(`${prefix}_METADATA`);
  validateWindowsAcl(metadata.identity, metadata.entries);
}

// Windows elevated tokens can create files owned by Administrators. Claim only objects
// just created by this process beneath the already verified private parent; never repair existing state.
export function claimNewWindowsPaths(paths) {
  if (process.platform !== 'win32' || !paths.length) return;
  run(`
foreach($path in $paths){
 $directory=[IO.Directory]::Exists($path)
 if($directory){$acl=[IO.Directory]::GetAccessControl($path)}else{$acl=[IO.File]::GetAccessControl($path)}
 if($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $identity.Value){
  $acl.SetOwner($identity)
  if($directory){[IO.Directory]::SetAccessControl($path,$acl)}else{[IO.File]::SetAccessControl($path,$acl)}
 }
}`, paths);
}
