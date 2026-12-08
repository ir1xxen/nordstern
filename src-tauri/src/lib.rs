mod apps;
mod autoruns;
mod checkup;
mod clipboard;
mod gpu;
mod network;
mod ping;
mod specs;
mod speed;
mod startup;
mod storage;
mod system;
mod tray;
mod updater;
mod wifi;

use std::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    updater::remember_exe();
    tauri::Builder::default()
        // must be first: a second launch just brings the running window back
        .plugin(tauri_plugin_single_instance::init(|app, _, _| tray::show(app)))
        .plugin(tauri_plugin_notification::init())
        .manage(Mutex::new(system::Probe::new()))
        .setup(|app| Ok(tray::setup(app.handle())?))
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
            wifi::wifi,
            wifi::wifi_password,
            apps::installed_apps,
            apps::open_uninstall_settings,
            apps::open_settings,
            tray::set_keep_in_tray,
            tray::notify,
            updater::check_update,
            updater::restart_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running NOVA Dynamics");
}
