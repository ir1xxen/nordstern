//! Programs that start with Windows. Switching one off sets the same flag Task Manager uses,
//! so nothing is deleted and it can be switched back on from either place.

use serde::Serialize;

#[derive(Serialize, Debug)]
pub struct StartupItem {
    /// where it is registered, needed to toggle it
    source: &'static str,
    name: String,
    command: String,
    enabled: bool,
    /// entries for all users need administrator rights, so they are read-only here
    editable: bool,
}

#[cfg(windows)]
mod imp {
    use super::StartupItem;
    use winreg::enums::*;
    use winreg::{RegKey, RegValue};

    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run";
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved";

    /// Task Manager marks a disabled entry with an odd first byte.
    pub fn flag_enabled(bytes: &[u8]) -> bool {
        bytes.first().map_or(true, |b| b & 1 == 0)
    }

    fn enabled(hive: &RegKey, kind: &str, name: &str) -> bool {
        hive.open_subkey(format!(r"{APPROVED}\{kind}"))
            .and_then(|k| k.get_raw_value(name))
            .map(|v| flag_enabled(&v.bytes))
            .unwrap_or(true)
    }

    fn from_key(out: &mut Vec<StartupItem>, hive: &RegKey, path: &str, source: &'static str, kind: &str, editable: bool) {
        let Ok(key) = hive.open_subkey(path) else { return };
        for (name, _) in key.enum_values().flatten() {
            let Ok(command) = key.get_value::<String, _>(&name) else { continue };
            let enabled = enabled(hive, kind, &name);
            out.push(StartupItem { source, name, command, enabled, editable });
        }
    }

    fn from_folder(out: &mut Vec<StartupItem>, base: &str, hive: &RegKey, source: &'static str, editable: bool) {
        let Ok(base) = std::env::var(base) else { return };
        let folder = format!(r"{base}\Microsoft\Windows\Start Menu\Programs\Startup");
        let Ok(read) = std::fs::read_dir(folder) else { return };
        for entry in read.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.eq_ignore_ascii_case("desktop.ini") {
                continue;
            }
            let enabled = enabled(hive, "StartupFolder", &name);
            let command = entry.path().to_string_lossy().into_owned();
            out.push(StartupItem { source, name, command, enabled, editable });
        }
    }

    pub fn list() -> Vec<StartupItem> {
        let user = RegKey::predef(HKEY_CURRENT_USER);
        let machine = RegKey::predef(HKEY_LOCAL_MACHINE);
        let mut out = Vec::new();
        from_key(&mut out, &user, RUN, "user", "Run", true);
        from_folder(&mut out, "APPDATA", &user, "user-folder", true);
        from_key(&mut out, &machine, RUN, "machine", "Run", false);
        from_key(&mut out, &machine, RUN32, "machine32", "Run32", false);
        from_folder(&mut out, "ProgramData", &machine, "machine-folder", false);
        out.sort_by_key(|i| i.name.to_lowercase());
        out
    }

    pub fn set(source: &str, name: &str, on: bool) -> Result<(), String> {
        let kind = match source {
            "user" => "Run",
            "user-folder" => "StartupFolder",
            _ => return Err("that one needs administrator rights. use task manager".into()),
        };
        if !list().iter().any(|i| i.source == source && i.name == name) {
            return Err("that entry no longer exists".into());
        }
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey(format!(r"{APPROVED}\{kind}"))
            .map_err(|e| e.to_string())?;
        let mut bytes = vec![0u8; 12];
        bytes[0] = if on { 2 } else { 3 };
        key.set_raw_value(name, &RegValue { bytes: bytes.into(), vtype: REG_BINARY })
            .map_err(|e| e.to_string())
    }
}

#[cfg(not(windows))]
mod imp {
    //! XDG autostart entries. Switching one off sets the flag desktop settings tools use, so
    //! the file stays and can be switched back on from either place.
    use super::StartupItem;
    use crate::desktop;
    use std::path::{Path, PathBuf};

    fn read_dir(out: &mut Vec<StartupItem>, dir: &Path, source: &'static str, editable: bool) {
        let Ok(read) = std::fs::read_dir(dir) else { return };
        for entry in read.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if !name.ends_with(".desktop") {
                continue;
            }
            let Ok(content) = std::fs::read_to_string(entry.path()) else { continue };
            let command = desktop::field(&content, "Exec").unwrap_or_default();
            let enabled = !desktop::is_true(&content, "Hidden") && !desktop::field(&content, "X-GNOME-Autostart-enabled").is_some_and(|v| v.eq_ignore_ascii_case("false"));
            out.push(StartupItem { source, name, command, enabled, editable });
        }
    }

    pub fn list() -> Vec<StartupItem> {
        let mut out = Vec::new();
        let user = desktop::autostart_dir();
        if let Some(dir) = &user {
            read_dir(&mut out, dir, "user-autostart", true);
        }
        // a system entry the user has their own copy of is already listed above
        let mut system = Vec::new();
        read_dir(&mut system, Path::new("/etc/xdg/autostart"), "machine-autostart", false);
        system.retain(|s| !out.iter().any(|u| u.name == s.name));
        out.extend(system);
        out.sort_by_key(|i| i.name.to_lowercase());
        out
    }

    pub fn set(source: &str, name: &str, on: bool) -> Result<(), String> {
        if source != "user-autostart" {
            return Err("that one belongs to the whole system. change it with your desktop's startup settings".into());
        }
        // `name` must be a plain file name, never a path
        if name.contains('/') || !name.ends_with(".desktop") {
            return Err("that entry no longer exists".into());
        }
        let path: PathBuf = desktop::autostart_dir().ok_or("couldn't find your config folder")?.join(name);
        let content = std::fs::read_to_string(&path).map_err(|_| "that entry no longer exists".to_string())?;
        let mut lines: Vec<String> = Vec::new();
        let mut inside = false;
        let mut placed = false;
        for line in content.lines() {
            let t = line.trim();
            if t.starts_with('[') {
                if inside && !placed {
                    lines.push(format!("X-GNOME-Autostart-enabled={on}"));
                    placed = true;
                }
                inside = t == "[Desktop Entry]";
            }
            let key = t.split('=').next().unwrap_or("").trim();
            if inside && key == "Hidden" {
                continue;
            }
            if inside && key == "X-GNOME-Autostart-enabled" {
                lines.push(format!("X-GNOME-Autostart-enabled={on}"));
                placed = true;
                continue;
            }
            lines.push(line.to_string());
        }
        if !placed {
            lines.push(format!("X-GNOME-Autostart-enabled={on}"));
        }
        std::fs::write(path, lines.join("\n") + "\n").map_err(|e| e.to_string())
    }
}

#[tauri::command(async)]
pub fn startup_items() -> Vec<StartupItem> {
    imp::list()
}

#[tauri::command(async)]
pub fn set_startup_item(source: String, name: String, enabled: bool) -> Result<(), String> {
    imp::set(&source, &name, enabled)
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn reads_flags_like_task_manager_and_protects_other_entries() {
        assert!(super::imp::flag_enabled(&[2, 0]));
        assert!(super::imp::flag_enabled(&[6, 0]));
        assert!(!super::imp::flag_enabled(&[3, 0]));
        assert!(super::imp::set("machine", "x", false).is_err());
        assert!(super::imp::set("user", "no-such-entry-nova", false).is_err());
    }
}
