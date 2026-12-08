//! Installed programs, read from the same registry list Windows uses. Uninstalling is left
//! to Windows itself.

use serde::Serialize;

#[derive(Serialize)]
pub struct App {
    name: String,
    publisher: String,
    /// bytes, as reported by the installer; many don't say
    size: Option<u64>,
}

#[cfg(windows)]
fn list() -> Vec<App> {
    use winreg::enums::*;
    use winreg::RegKey;
    const PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    const PATH32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";

    let mut out: Vec<App> = Vec::new();
    for (hive, path) in [(HKEY_LOCAL_MACHINE, PATH), (HKEY_LOCAL_MACHINE, PATH32), (HKEY_CURRENT_USER, PATH)] {
        let Ok(root) = RegKey::predef(hive).open_subkey(path) else { continue };
        for id in root.enum_keys().flatten() {
            let Ok(key) = root.open_subkey(&id) else { continue };
            let text = |name: &str| key.get_value::<String, _>(name).unwrap_or_default();
            let name = text("DisplayName").trim().to_string();
            // hidden components and patches of other programs are not apps
            if name.is_empty() || key.get_value::<u32, _>("SystemComponent").unwrap_or(0) == 1 || !text("ParentKeyName").is_empty() {
                continue;
            }
            let size = key.get_value::<u32, _>("EstimatedSize").ok().filter(|&k| k > 0).map(|k| k as u64 * 1024);
            out.push(App { name, publisher: text("Publisher"), size });
        }
    }
    out.sort_by(|a, b| b.size.cmp(&a.size).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    out.dedup_by(|a, b| a.name == b.name);
    out
}

#[cfg(not(windows))]
fn list() -> Vec<App> {
    Vec::new()
}

#[tauri::command(async)]
pub fn installed_apps() -> Vec<App> {
    list()
}

#[tauri::command]
pub fn open_uninstall_settings() -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg("ms-settings:appsfeatures")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Opens one of a few windows settings screens; nothing else can be passed through.
#[tauri::command]
pub fn open_settings(page: String) -> Result<(), String> {
    let target = match page.as_str() {
        "updates" => "ms-settings:windowsupdate",
        "security" => "windowsdefender:",
        "network" => "ms-settings:network-status",
        _ => return Err("unknown settings page".into()),
    };
    std::process::Command::new("explorer").arg(target).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn finds_installed_programs() {
        let apps = super::installed_apps();
        println!("{} apps, {} with size", apps.len(), apps.iter().filter(|a| a.size.is_some()).count());
        assert!(!apps.is_empty());
    }
}
