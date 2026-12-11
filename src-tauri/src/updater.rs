//! Self-replacing updater for the portable .exe.
//!
//! On request it reads `latest.json` from the repository's newest GitHub release, downloads the
//! new executable, verifies its signature against the public key compiled into this build and
//! only then swaps it into place. The new version runs from the next start.
//!
//! Disabled until both fields in `update.json` are filled in, and always in debug builds.

use base64::Engine;
use minisign_verify::{PublicKey, Signature};
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

const CONFIG: &str = include_str!("../update.json");
const MAX_BYTES: u64 = 100 * 1024 * 1024;

/// Path of the executable as it was at startup (it moves once it has been replaced).
static EXE: OnceLock<PathBuf> = OnceLock::new();
/// Version already swapped in during this run; also serialises concurrent checks.
static INSTALLED: Mutex<Option<String>> = Mutex::new(None);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Config {
    repo: String,
    public_key: String,
}

#[derive(Deserialize)]
struct Manifest {
    version: String,
    url: String,
    signature: String,
}

#[derive(Serialize)]
pub struct Status {
    /// "disabled" | "current" | "ready"
    state: &'static str,
    version: Option<String>,
}

pub fn remember_exe() {
    if let Ok(path) = std::env::current_exe() {
        let _ = EXE.set(path);
    }
}

/// Minisign files produced by `tauri signer` are wrapped in base64.
fn unwrap_b64(value: &str) -> Result<String, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(value.trim())
        .map_err(|e| format!("bad base64: {e}"))?;
    String::from_utf8(bytes).map_err(|e| e.to_string())
}

fn verify(data: &[u8], signature: &str, public_key: &str, file_name: &str) -> Result<(), String> {
    let key = PublicKey::decode(&unwrap_b64(public_key)?).map_err(|e| e.to_string())?;
    let sig = Signature::decode(&unwrap_b64(signature)?).map_err(|e| e.to_string())?;
    key.verify(data, &sig, true)
        .map_err(|_| "signature check failed".to_string())?;
    // The signed comment names the file, which carries the version. This stops an old signed
    // build from being served again under a newer version number.
    let signed = sig.trusted_comment().rsplit("file:").next().unwrap_or("");
    if signed != file_name {
        return Err(format!("signature is for '{signed}', expected '{file_name}'"));
    }
    Ok(())
}

fn check() -> Result<Status, String> {
    let status = |state, version| Ok(Status { state, version });
    let cfg: Config = serde_json::from_str(CONFIG).map_err(|e| format!("update.json: {e}"))?;
    // only the portable Windows exe replaces itself; on Linux the package manager or AppImage update does it
    if cfg!(debug_assertions) || !cfg!(windows) || cfg.repo.is_empty() || cfg.public_key.is_empty() {
        return status("disabled", None);
    }

    let mut installed = INSTALLED.lock().map_err(|e| e.to_string())?;
    let agent = ureq::AgentBuilder::new()
        .https_only(true)
        .timeout_connect(Duration::from_secs(10))
        .timeout(Duration::from_secs(300))
        .build();

    let url = format!("https://github.com/{}/releases/latest/download/latest.json", cfg.repo);
    let text = agent
        .get(&url)
        .call()
        .map_err(|e| e.to_string())?
        .into_string()
        .map_err(|e| e.to_string())?;
    let manifest: Manifest = serde_json::from_str(&text).map_err(|e| format!("latest.json: {e}"))?;

    let latest = semver::Version::parse(&manifest.version).map_err(|e| e.to_string())?;
    let running = semver::Version::parse(env!("CARGO_PKG_VERSION")).map_err(|e| e.to_string())?;
    if installed.as_deref() == Some(manifest.version.as_str()) {
        return status("ready", installed.clone());
    }
    if latest <= running {
        return status("current", None);
    }

    let mut data = Vec::new();
    agent
        .get(&manifest.url)
        .call()
        .map_err(|e| e.to_string())?
        .into_reader()
        .take(MAX_BYTES)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    verify(&data, &manifest.signature, &cfg.public_key, &format!("nova-dynamics_{latest}.exe"))?;

    let staged = std::env::temp_dir().join(format!("nova-update-{}.exe", std::process::id()));
    std::fs::write(&staged, &data).map_err(|e| e.to_string())?;
    let swapped = self_replace::self_replace(&staged);
    let _ = std::fs::remove_file(&staged);
    swapped.map_err(|e| format!("could not replace the executable (read-only folder?): {e}"))?;

    *installed = Some(manifest.version.clone());
    status("ready", Some(manifest.version))
}

#[tauri::command]
pub async fn check_update() -> Result<Status, String> {
    tauri::async_runtime::spawn_blocking(check)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn restart_app(app: tauri::AppHandle) -> Result<(), String> {
    let exe = EXE.get().ok_or("executable path unknown")?;
    crate::window::save(&app);
    std::process::Command::new(exe).spawn().map_err(|e| e.to_string())?;
    // let the new copy start instead of being handed back to this one
    tauri_plugin_single_instance::destroy(&app);
    app.exit(0);
    Ok(())
}
