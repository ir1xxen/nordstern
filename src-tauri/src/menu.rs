//! The right-click menu by the clock: a small window of our own, so it matches the app.

use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

/// keep in step with .traymenu in styles.css
const SIZE: (f64, f64) = (196.0, 195.0);

/// made at launch and kept hidden, so it opens without a wait
pub fn create(app: &AppHandle) -> tauri::Result<()> {
    WebviewWindowBuilder::new(app, "menu", WebviewUrl::App("index.html".into()))
        .title("Nordstern menu")
        .inner_size(SIZE.0, SIZE.1)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(false)
        .focused(false)
        .build()?;
    Ok(())
}

/// opens above and beside the cursor, staying on that screen
pub fn open(app: &AppHandle, at: PhysicalPosition<f64>) {
    let Some(menu) = app.get_webview_window("menu") else { return };
    if let Ok(Some(screen)) = app.monitor_from_point(at.x, at.y) {
        let scale = screen.scale_factor();
        let (w, h) = (SIZE.0 * scale, SIZE.1 * scale);
        let area = screen.work_area();
        let (left, top) = (area.position.x as f64, area.position.y as f64);
        let (right, bottom) = (left + area.size.width as f64, top + area.size.height as f64);
        let x = if at.x + w > right { at.x - w } else { at.x };
        let y = (at.y - h).min(bottom - h).max(top);
        let _ = menu.set_position(PhysicalPosition::new(x.max(left) as i32, y as i32));
    }
    let _ = menu.set_size(LogicalSize::new(SIZE.0, SIZE.1));
    let _ = menu.show();
    let _ = menu.set_focus();
}

#[tauri::command]
pub fn tray_pick(app: AppHandle, what: String) {
    if let Some(menu) = app.get_webview_window("menu") {
        let _ = menu.hide();
    }
    match what.as_str() {
        "open" => crate::window::show(&app),
        "small" | "speed" => {
            crate::window::show(&app);
            let _ = app.emit_to("main", "tray", what);
        }
        // copying works with the window hidden
        "report" => {
            let _ = app.emit_to("main", "tray", what);
        }
        "quit" => app.exit(0),
        _ => {}
    }
}
