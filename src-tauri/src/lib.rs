mod network;
mod startup;
mod storage;
mod system;
mod updater;

use std::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    updater::remember_exe();
    tauri::Builder::default()
        .manage(Mutex::new(system::Probe::new()))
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
            updater::check_update,
            updater::restart_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running NOVA Dynamics");
}
