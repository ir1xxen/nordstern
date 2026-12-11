//! Drive health, Windows status and recent crashes. All of it is read-only and works without
//! administrator rights, by asking Windows through its own PowerShell.

use serde_json::Value;

#[cfg(windows)]
const SCRIPT: &str = r#"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
function try-get($block) { try { & $block } catch { $null } }
$since = (Get-Date).AddDays(-30)
function events($log, $provider, $ids) {
  try { @(Get-WinEvent -FilterHashtable @{ LogName = $log; ProviderName = $provider; Id = $ids; StartTime = $since } -MaxEvents 50) }
  catch { if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { @() } else { throw } }
}
function stamp($e) { [DateTimeOffset]::new($e.TimeCreated).ToUnixTimeMilliseconds() }
$recent = (Get-Date).AddDays(-30)
function changes {
  $keys = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
  $programs = Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 -and $_.InstallDate -match '^\d{8}$' } | ForEach-Object {
    $day = [DateTime]::MinValue
    if ([DateTime]::TryParseExact($_.InstallDate, 'yyyyMMdd', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$day) -and $day -ge $recent) {
      @{ at = [DateTimeOffset]::new($day).ToUnixTimeMilliseconds(); kind = 'program'; name = "$($_.DisplayName)" }
    }
  } | Sort-Object { $_.name } -Unique
  # defender's several-a-day definition updates would bury everything else
  $updates = events 'System' 'Microsoft-Windows-WindowsUpdateClient' 19 | Where-Object { $_.TimeCreated -ge $recent -and "$($_.Properties[0].Value)" -notmatch 'KB2267602|^9[A-Z0-9]{11}-' } | ForEach-Object { @{ at = (stamp $_); kind = 'windows update'; name = "$($_.Properties[0].Value)" } }
  # newest first, so the first time a name shows up is the latest
  $names = @{}
  $drivers = events 'System' 'Service Control Manager' 7045 | Where-Object { $_.TimeCreated -ge $recent } | ForEach-Object {
    $name = "$($_.Properties[0].Value)"
    if (-not $names[$name]) { $names[$name] = $true; @{ at = (stamp $_); kind = $(if ("$($_.Properties[2].Value)" -match 'driver') { 'driver' } else { 'service' }); name = $name } }
  }
  @($programs) + @($updates) + @($drivers) | Where-Object { $_ }
}
if ($part -eq 'quick') { $out = [ordered]@{
  drives = try-get { ,@(Get-PhysicalDisk | ForEach-Object { @{ name = "$($_.FriendlyName)"; kind = "$($_.MediaType)"; health = "$($_.HealthStatus)" } }) }
  restart = try-get { (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') }
  antivirus = try-get { ,@(Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | ForEach-Object { @{ name = "$($_.displayName)"; on = ((($_.productState -shr 12) -band 15) -eq 1) } }) }
} }
if ($part -eq 'updates') { $out = [ordered]@{
  updates = try-get { $s = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher(); $s.Online = $false; $s.Search('IsInstalled=0 and IsHidden=0').Updates.Count }
} }
if ($part -eq 'events') { $out = [ordered]@{
  bluescreens = try-get { ,@(events 'System' 'Microsoft-Windows-WER-SystemErrorReporting' 1001 | ForEach-Object { @{ at = (stamp $_); code = [Convert]::ToInt64(("$($_.Properties[0].Value)" -split ' ')[0], 16) } }) }
  shutdowns = try-get { ,@(events 'System' 'Microsoft-Windows-Kernel-Power' 41 | ForEach-Object { stamp $_ }) }
  changes = try-get { ,@(changes) }
  crashes = try-get { ,@(@(events 'Application' 'Application Error' 1000) + @(events 'Application' 'Application Hang' 1002) | Sort-Object TimeCreated -Descending | ForEach-Object { @{ at = (stamp $_); app = "$($_.Properties[0].Value)"; froze = ($_.Id -eq 1002) } }) }
} }
$out | ConvertTo-Json -Depth 4 -Compress
"#;

#[cfg(windows)]
#[tauri::command(async)]
pub fn checkup(part: String) -> Result<Value, String> {
    // goes into the script, so only these exact words get through
    if !["quick", "updates", "events"].contains(&part.as_str()) {
        return Err("unknown part".into());
    }
    use std::os::windows::process::CommandExt;
    const NO_WINDOW: u32 = 0x0800_0000;
    // full path, so a stray powershell.exe next to the app can never be picked up
    let root = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
    let output = std::process::Command::new(format!(r"{root}\System32\WindowsPowerShell\v1.0\powershell.exe"))
        .args(["-NoProfile", "-NonInteractive", "-Command", &format!("$part = '{part}'\n{SCRIPT}")])
        .creation_flags(NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&output.stdout).map_err(|_| "windows didn't answer the checkup".into())
}

#[cfg(not(windows))]
#[tauri::command(async)]
pub fn checkup(_part: String) -> Result<Value, String> {
    Err("the checkup isn't available on this system yet".into())
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn checks_this_pc() {
        let ask = |part: &str| {
            let started = std::time::Instant::now();
            let out = super::checkup(part.into()).unwrap();
            println!("{part} took {:?}: {:.300}", started.elapsed(), out.to_string());
            out
        };
        let quick = ask("quick");
        assert!(quick["drives"].is_array() && quick["antivirus"].is_array() && quick["restart"].is_boolean());
        assert!(ask("updates")["updates"].is_number());
        let events = ask("events");
        assert!(events["crashes"].is_array() && events["changes"].is_array() && events["bluescreens"].is_array());
        assert!(super::checkup("x'; exit".into()).is_err());
    }
}
