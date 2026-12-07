# builds the portable exe without baking your windows username or folder names into it
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

$cargo = if ($env:CARGO_HOME) { $env:CARGO_HOME } else { "$HOME\.cargo" }
# later entries win, so the most general path goes first
$flags = @(
  "--remap-path-prefix=$HOME=home",
  "--remap-path-prefix=$cargo=cargo",
  "--remap-path-prefix=$root=app"
)
$env:CARGO_ENCODED_RUSTFLAGS = $flags -join [char]0x1f

npm run tauri build -- --no-bundle
if ($LASTEXITCODE -ne 0) { throw "build failed" }

# refuse to hand over an exe that still mentions the user folder
$exe = "$root\src-tauri\target\release\nova-dynamics-terminal.exe"
$content = [Text.Encoding]::GetEncoding(28591).GetString([IO.File]::ReadAllBytes($exe))
if ($content.IndexOf($HOME, [StringComparison]::OrdinalIgnoreCase) -ge 0) { throw "the exe still contains your user folder path, don't share it" }
Write-Host "built $exe (no user folder paths inside)"
