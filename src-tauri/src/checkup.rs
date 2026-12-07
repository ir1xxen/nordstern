//! Drive health, Windows status and recent crashes. All of it is read-only and works without
//! administrator rights, by asking Windows through its own PowerShell.

use serde_json::Value;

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
$out = [ordered]@{
  drives = try-get { ,@(Get-PhysicalDisk | ForEach-Object { @{ name = "$($_.FriendlyName)"; kind = "$($_.MediaType)"; health = "$($_.HealthStatus)" } }) }
  restart = try-get { (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') }
  updates = try-get { $s = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher(); $s.Online = $false; $s.Search('IsInstalled=0 and IsHidden=0').Updates.Count }
  antivirus = try-get { ,@(Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | ForEach-Object { @{ name = "$($_.displayName)"; on = ((($_.productState -shr 12) -band 15) -eq 1) } }) }
  bluescreens = try-get { ,@(events 'System' 'Microsoft-Windows-WER-SystemErrorReporting' 1001 | ForEach-Object { stamp $_ }) }
  shutdowns = try-get { ,@(events 'System' 'Microsoft-Windows-Kernel-Power' 41 | ForEach-Object { stamp $_ }) }
  crashes = try-get { ,@(@(events 'Application' 'Application Error' 1000) + @(events 'Application' 'Application Hang' 1002) | Sort-Object TimeCreated -Descending | ForEach-Object { @{ at = (stamp $_); app = "$($_.Properties[0].Value)"; froze = ($_.Id -eq 1002) } }) }
}
$out | ConvertTo-Json -Depth 4 -Compress
"#;

#[cfg(windows)]
#[tauri::command(async)]
pub fn checkup() -> Result<Value, String> {
    use std::os::windows::process::CommandExt;
    const NO_WINDOW: u32 = 0x0800_0000;
    // full path, so a stray powershell.exe next to the app can never be picked up
    let root = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
    let output = std::process::Command::new(format!(r"{root}\System32\WindowsPowerShell\v1.0\powershell.exe"))
        .args(["-NoProfile", "-NonInteractive", "-Command", SCRIPT])
        .creation_flags(NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&output.stdout).map_err(|_| "windows didn't answer the checkup".into())
}

#[cfg(not(windows))]
#[tauri::command(async)]
pub fn checkup() -> Result<Value, String> {
    Err("only available on windows".into())
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn checks_this_pc() {
        let out = super::checkup().unwrap();
        println!("{out}");
        assert!(out["drives"].is_array() && out["crashes"].is_array());
    }
}
