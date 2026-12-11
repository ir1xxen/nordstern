mod apps;
mod autoruns;
mod backup;
mod checkup;
mod clipboard;
mod desktop;
mod gpu;
mod hotkey;
mod menu;
mod network;
mod ping;
mod router;
mod specs;
mod speed;
mod startup;
mod storage;
mod system;
mod tools;
mod tray;
mod updater;
mod wifi;
mod window;

use std::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    updater::remember_exe();
    tauri::Builder::default()
        // must be first: a second launch just brings the running window back
        .plugin(tauri_plugin_single_instance::init(|app, _, _| tray::show(app)))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(hotkey::plugin())
        .manage(Mutex::new(system::Probe::new()))
        .setup(|app| {
            tray::setup(app.handle())?;
            startup::upgrade();
            window::restore(app.handle());
            Ok(())
        })
        .on_window_event(tray::on_window_event)
        .invoke_handler(tauri::generate_handler![
            system::sample,
            system::end_process,
            network::latency,
            network::ports,
            storage::scan_folder,
            storage::cancel_scan,
            storage::home_folder,
            storage::open_folder,
            startup::startup_enabled,
            startup::set_startup,
            autoruns::startup_items,
            autoruns::set_startup_item,
            specs::specs,
            speed::speed_down,
            speed::speed_up,
            gpu::gpu_temps,
            checkup::checkup,
            clipboard::copy_text,
            ping::ping_region,
            tools::save_file,
            tools::pick_folder,
            tools::save_into,
            tools::hash_file,
            router::router,
            router::fullscreen,
            wifi::wifi,
            wifi::wifi_password,
            apps::installed_apps,
            apps::open_uninstall_settings,
            apps::open_settings,
            tray::set_keep_in_tray,
            tray::notify,
            updater::check_update,
            updater::restart_app,
            menu::tray_pick,
            window::set_small,
            window::ready,
            window::boot_time,
            hotkey::set_hotkey,
            backup::export_settings,
            backup::import_settings
        ])
        .build(tauri::generate_context!())
        .expect("error while running Nordstern")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                window::save(app);
            }
        });
}
