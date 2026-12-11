//! "start with windows" via the current user's Run key (no administrator rights needed).
//! On Linux it is an autostart entry in the user's config folder instead.

#[cfg(windows)]
mod imp {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    const KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const VALUE: &str = "NovaDynamics";

    fn command() -> Result<String, String> {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        Ok(format!("\"{}\" --quiet", exe.display()))
    }

    /// versions before 0.4.1 started with a window, so their entry gets the flag
    pub fn upgrade() {
        let Ok(new) = command() else { return };
        let old = new.trim_end_matches(" --quiet");
        let saved = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(KEY)
            .and_then(|k| k.get_value::<String, _>(VALUE));
        if saved.is_ok_and(|v| v == old) {
            let _ = set(true);
        }
    }

    pub fn get() -> bool {
        RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey(KEY)
            .and_then(|k| k.get_value::<String, _>(VALUE))
            .map(|v| command().map(|c| c == v).unwrap_or(false))
            .unwrap_or(false)
    }

    pub fn set(enabled: bool) -> Result<(), String> {
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey(KEY)
            .map_err(|e| e.to_string())?;
        if enabled {
            key.set_value(VALUE, &command()?).map_err(|e| e.to_string())
        } else {
            match key.delete_value(VALUE) {
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
                _ => Ok(()),
            }
        }
    }
}

#[cfg(not(windows))]
mod imp {
    //! "start with the computer" through an XDG autostart entry in the user's own config folder.
    use crate::desktop;
    use std::path::PathBuf;

    fn file() -> Option<PathBuf> {
        desktop::autostart_dir().map(|d| d.join("nordstern.desktop"))
    }

    /// An AppImage runs from a temporary mount, the file itself is what must be started.
    fn command() -> Result<String, String> {
        let exe = match std::env::var_os("APPIMAGE") {
            Some(path) => PathBuf::from(path),
            None => std::env::current_exe().map_err(|e| e.to_string())?,
        };
        let path = exe.to_string_lossy();
        // the Exec key has its own quoting rules: wrap in quotes, escape the few special characters
        let quoted: String = path.chars().flat_map(|c| if "\\\"`$".contains(c) { vec!['\\', c] } else { vec![c] }).collect();
        Ok(format!("\"{quoted}\" --quiet"))
    }

    pub fn upgrade() {}

    pub fn get() -> bool {
        let (Some(file), Ok(command)) = (file(), command()) else { return false };
        std::fs::read_to_string(file).is_ok_and(|c| desktop::field(&c, "Exec").as_deref() == Some(command.as_str()))
    }

    pub fn set(enabled: bool) -> Result<(), String> {
        let file = file().ok_or("couldn't find your config folder")?;
        if !enabled {
            return match std::fs::remove_file(&file) {
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
                _ => Ok(()),
            };
        }
        std::fs::create_dir_all(file.parent().ok_or("bad path")?).map_err(|e| e.to_string())?;
        let entry = format!("[Desktop Entry]\nType=Application\nName=Nordstern\nExec={}\nTerminal=false\n", command()?);
        std::fs::write(file, entry).map_err(|e| e.to_string())
    }
}

pub use imp::upgrade;

#[tauri::command]
pub fn startup_enabled() -> bool {
    imp::get()
}

#[tauri::command]
pub fn set_startup(enabled: bool) -> Result<(), String> {
    imp::set(enabled)
}
