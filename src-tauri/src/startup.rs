//! "start with windows" via the current user's Run key (no administrator rights needed).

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
    pub fn upgrade() {}
    pub fn get() -> bool {
        false
    }
    pub fn set(_: bool) -> Result<(), String> {
        Err("only available on windows".into())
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
