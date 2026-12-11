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
    // every app with a menu entry; Linux has no common record of installed size
    use crate::desktop;
    let mut dirs = vec![
        std::path::PathBuf::from("/usr/share/applications"),
        std::path::PathBuf::from("/var/lib/flatpak/exports/share/applications"),
        std::path::PathBuf::from("/var/lib/snapd/desktop/applications"),
    ];
    if let Some(home) = desktop::home() {
        dirs.push(home.join(".local/share/applications"));
        dirs.push(home.join(".local/share/flatpak/exports/share/applications"));
    }
    let mut out: Vec<App> = Vec::new();
    for dir in dirs {
        let Ok(read) = std::fs::read_dir(dir) else { continue };
        for entry in read.flatten() {
            let Ok(content) = std::fs::read_to_string(entry.path()) else { continue };
            if desktop::field(&content, "Type").as_deref() != Some("Application") || desktop::is_true(&content, "NoDisplay") || desktop::is_true(&content, "Hidden") {
                continue;
            }
            let Some(name) = desktop::field(&content, "Name").filter(|n| !n.is_empty()) else { continue };
            out.push(App { name, publisher: String::new(), size: None });
        }
    }
    out.sort_by_key(|a| a.name.to_lowercase());
    out.dedup_by(|a, b| a.name == b.name);
    out
}

/// Starts the first of these programs that exists, so it works on whichever desktop is installed.
#[cfg(not(windows))]
fn open_first(options: &[&[&str]]) -> Result<(), String> {
    for option in options {
        if let Ok(child) = std::process::Command::new(option[0]).args(&option[1..]).spawn() {
            // reaped in the background so it never lingers as a zombie
            std::thread::spawn(move || {
                let mut child = child;
                let _ = child.wait();
            });
            return Ok(());
        }
    }
    Err("couldn't find a settings app for this desktop".into())
}

#[tauri::command(async)]
pub fn installed_apps() -> Vec<App> {
    list()
}

#[tauri::command]
pub fn open_uninstall_settings() -> Result<(), String> {
    #[cfg(windows)]
    return std::process::Command::new("explorer")
        .arg("ms-settings:appsfeatures")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string());
    #[cfg(not(windows))]
    open_first(&[&["gnome-software"], &["plasma-discover"], &["pamac-manager"], &["xdg-open", "appstream://"]])
}

/// Opens one of a few windows settings screens; nothing else can be passed through.
#[tauri::command]
pub fn open_settings(page: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        let target = match page.as_str() {
            "updates" => "ms-settings:windowsupdate",
            "security" => "windowsdefender:",
            "network" => "ms-settings:network-status",
            _ => return Err("unknown settings page".into()),
        };
        std::process::Command::new("explorer").arg(target).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    match page.as_str() {
        "updates" => open_first(&[&["gnome-software", "--mode=updates"], &["plasma-discover", "--mode", "update"], &["pamac-manager"]]),
        "network" => open_first(&[&["gnome-control-center", "network"], &["systemsettings", "kcm_networkmanagement"], &["nm-connection-editor"]]),
        "security" => Err("linux has no single security page".into()),
        _ => Err("unknown settings page".into()),
    }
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
