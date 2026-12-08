//! An optional shortcut to show or hide the app. A normal Windows hotkey, nothing hooks into other programs.

use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const CHOICES: [&str; 3] = ["ctrl+alt+n", "ctrl+alt+space", "ctrl+shift+f10"];

pub fn plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _, event| {
            if event.state() == ShortcutState::Pressed {
                toggle(app);
            }
        })
        .build()
}

fn toggle(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    let in_front = w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false) && !w.is_minimized().unwrap_or(true);
    if in_front {
        let _ = w.hide();
    } else {
        crate::window::show(app);
    }
}

#[tauri::command]
pub fn set_hotkey(app: AppHandle, keys: String) -> Result<(), String> {
    let shortcuts = app.global_shortcut();
    shortcuts.unregister_all().map_err(|e| e.to_string())?;
    if keys.is_empty() {
        return Ok(());
    }
    if !CHOICES.contains(&keys.as_str()) {
        return Err("not one of the shortcuts".into());
    }
    shortcuts
        .register(keys.as_str())
        .map_err(|_| "another program already uses that shortcut, pick a different one".to_string())
}
