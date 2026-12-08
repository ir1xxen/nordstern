//! Tray icon, "keep running when closed" and Windows notifications.

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Window, WindowEvent};
use tauri_plugin_notification::NotificationExt;

static KEEP_IN_TRAY: AtomicBool = AtomicBool::new(false);

pub use crate::window::show;

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    register_name(app);
    crate::menu::create(app)?;
    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Nordstern")
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button, button_state: MouseButtonState::Up, position, .. } = event {
                match button {
                    MouseButton::Left => show(tray.app_handle()),
                    MouseButton::Right => crate::menu::open(tray.app_handle(), position),
                    _ => {}
                }
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

/// A portable exe has no installer to register its name, so notifications need this to show up.
fn register_name(app: &AppHandle) {
    #[cfg(windows)]
    {
        use winreg::enums::HKEY_CURRENT_USER;
        let path = format!(r"Software\Classes\AppUserModelId\{}", app.config().identifier);
        if let Ok((key, _)) = winreg::RegKey::predef(HKEY_CURRENT_USER).create_subkey(path) {
            let _ = key.set_value("DisplayName", &"Nordstern");
        }
    }
    #[cfg(not(windows))]
    let _ = app;
}

pub fn on_window_event(window: &Window, event: &WindowEvent) {
    if window.label() == "menu" {
        match event {
            // clicking anywhere else closes it
            WindowEvent::Focused(false) => {
                let _ = window.hide();
            }
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let _ = window.hide();
            }
            _ => {}
        }
        return;
    }
    if let Some(w) = window.get_webview_window("main") {
        match event {
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => crate::window::track(&w),
            WindowEvent::Focused(false) | WindowEvent::CloseRequested { .. } => crate::window::save(window.app_handle()),
            _ => {}
        }
    }
    if let WindowEvent::CloseRequested { api, .. } = event {
        if KEEP_IN_TRAY.load(Ordering::Relaxed) {
            api.prevent_close();
            let _ = window.hide();
        } else {
            // the hidden menu window would otherwise keep the app running
            window.app_handle().exit(0);
        }
    }
}

#[tauri::command]
pub fn set_keep_in_tray(enabled: bool) {
    KEEP_IN_TRAY.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
pub fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}
