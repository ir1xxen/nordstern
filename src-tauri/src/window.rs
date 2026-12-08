//! Remembers where the full window was, and shows it once the page is ready.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

#[derive(Serialize, Deserialize, Clone, Copy)]
struct Spot {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

static SPOT: Mutex<Option<Spot>> = Mutex::new(None);
/// the small view has its own size and spot, so it is never recorded here
static SMALL: AtomicBool = AtomicBool::new(false);
static SHOWN: AtomicBool = AtomicBool::new(false);
static MAXIMIZE_LATER: AtomicBool = AtomicBool::new(false);

/// true when windows started the app, so it should stay by the clock
pub fn quiet() -> bool {
    std::env::args().any(|a| a == "--quiet")
}

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("window.json"))
}

pub fn restore(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    let saved = file(app)
        .and_then(|f| std::fs::read(f).ok())
        .and_then(|b| serde_json::from_slice::<Spot>(&b).ok());
    if let Some(s) = saved {
        // skip the spot if the screen it was on is gone
        let visible = w.available_monitors().unwrap_or_default().iter().any(|m| {
            let (p, size) = (m.position(), m.size());
            s.x + s.width as i32 > p.x + 100
                && s.x < p.x + size.width as i32 - 100
                && s.y >= p.y - 20
                && s.y < p.y + size.height as i32 - 60
        });
        if visible {
            let _ = w.set_position(PhysicalPosition::new(s.x, s.y));
            let _ = w.set_size(PhysicalSize::new(s.width, s.height));
        }
        // maximizing shows a hidden window, so it waits for show()
        MAXIMIZE_LATER.store(s.maximized, Ordering::Relaxed);
        *SPOT.lock().unwrap() = Some(s);
    }
    if !quiet() {
        // in case the page never says it is ready
        let app = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_secs(4));
            if !SHOWN.load(Ordering::Relaxed) {
                show(&app);
            }
        });
    }
}

pub fn show(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    SHOWN.store(true, Ordering::Relaxed);
    let _ = w.show();
    let _ = w.unminimize();
    if MAXIMIZE_LATER.swap(false, Ordering::Relaxed) && !SMALL.load(Ordering::Relaxed) {
        let _ = w.maximize();
    }
    let _ = w.set_focus();
}

/// Called on every move and resize.
pub fn track(w: &WebviewWindow) {
    if SMALL.load(Ordering::Relaxed) || !w.is_visible().unwrap_or(false) || w.is_minimized().unwrap_or(true) {
        return;
    }
    let (Ok(p), Ok(size), Ok(maximized)) = (w.outer_position(), w.inner_size(), w.is_maximized()) else { return };
    let mut spot = SPOT.lock().unwrap();
    match spot.as_mut() {
        // keep the normal size underneath, for when it is un-maximized
        Some(s) if maximized => s.maximized = true,
        _ => *spot = Some(Spot { x: p.x, y: p.y, width: size.width, height: size.height, maximized }),
    }
}

pub fn save(app: &AppHandle) {
    let Some(spot) = *SPOT.lock().unwrap() else { return };
    let Some(path) = file(app) else { return };
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_vec(&spot) {
        let _ = std::fs::write(path, json);
    }
}

/// when windows started, in seconds
#[tauri::command]
pub fn boot_time() -> u64 {
    sysinfo::System::boot_time()
}

#[tauri::command]
pub fn set_small(app: AppHandle, on: bool) {
    if on {
        save(&app);
    }
    SMALL.store(on, Ordering::Relaxed);
}

/// The page has restored itself and can be seen.
#[tauri::command]
pub fn ready(app: AppHandle) {
    if !quiet() && !SHOWN.load(Ordering::Relaxed) {
        show(&app);
    }
}
