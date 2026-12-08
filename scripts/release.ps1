# builds a signed release into the release folder. it never publishes anything
# usage: powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 0.2.1
param(
  [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
  [string]$Key = "$HOME\.tauri\nova.key"
)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

$config = Get-Content src-tauri\update.json -Raw | ConvertFrom-Json
if (-not $config.repo -or -not $config.publicKey) { throw "fill in repo and publicKey in src-tauri\update.json first (see UPDATES.md)" }
if (-not (Test-Path $Key)) { throw "no signing key at $Key (see UPDATES.md)" }

# write the version into the three places that carry it (utf-8, no bom)
function Set-Version($file, $pattern) {
  $path = Join-Path $root $file
  $text = [IO.File]::ReadAllText($path)
  $new = ([regex]$pattern).Replace($text, "`${1}$Version`${2}", 1)
  [IO.File]::WriteAllText($path, $new)
}
Set-Version "package.json" '("version":\s*")[^"]+(")'
Set-Version "src-tauri\tauri.conf.json" '("version":\s*")[^"]+(")'
Set-Version "src-tauri\Cargo.toml" '(?m)(^version\s*=\s*")[^"]+(")'

& "$PSScriptRoot\build.ps1"

New-Item -ItemType Directory -Force release | Out-Null
# copies from before the rename only accept an update signed under the old file name
$name = "nova-dynamics_$Version.exe"
Copy-Item src-tauri\target\release\nova-dynamics-terminal.exe "release\$name" -Force

# asks for the key password
npx tauri signer sign -f $Key "release\$name"
if ($LASTEXITCODE -ne 0) { throw "signing failed" }

$manifest = [ordered]@{
  version   = $Version
  url       = "https://github.com/$($config.repo)/releases/download/v$Version/$name"
  signature = (Get-Content "release\$name.sig" -Raw).Trim()
} | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $root "release\latest.json"), $manifest)
# the one people download gets the new name
Copy-Item "release\$name" "release\nordstern_$Version.exe" -Force

Write-Host ""
Write-Host "built release\$name. to publish it:"
Write-Host "  gh release create v$Version release\nordstern_$Version.exe release\$name release\latest.json --repo $($config.repo) --title v$Version --notes `"`""
