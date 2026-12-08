//! Saving your settings to a file you pick, and reading one back.

use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder};

const LIMIT: u64 = 1_000_000;

fn picker(app: &AppHandle, window: &WebviewWindow) -> FileDialogBuilder<tauri::Wry> {
    app.dialog().file().set_parent(window).add_filter("settings", &["json"])
}

/// false if the dialog was closed
#[tauri::command]
pub async fn export_settings(app: AppHandle, window: WebviewWindow, text: String) -> Result<bool, String> {
    let Some(file) = picker(&app, &window).set_file_name("nova-settings.json").blocking_save_file() else {
        return Ok(false);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    std::fs::write(path, text).map_err(|e| e.to_string())?;
    Ok(true)
}

/// nothing if the dialog was closed
#[tauri::command]
pub async fn import_settings(app: AppHandle, window: WebviewWindow) -> Result<Option<String>, String> {
    let Some(file) = picker(&app, &window).blocking_pick_file() else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    if std::fs::metadata(&path).map_err(|e| e.to_string())?.len() > LIMIT {
        return Err("that file is too big to be a settings file".into());
    }
    std::fs::read_to_string(path).map(Some).map_err(|_| "could not read that file".into())
}
