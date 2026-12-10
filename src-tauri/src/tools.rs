//! Saving files the tools make, and checking the fingerprint of a file. Only places you pick are touched.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

/// kept here, so the page can never choose where to write by itself
static FOLDER: Mutex<Option<PathBuf>> = Mutex::new(None);

/// the file name travels in a header, percent encoded, and the file itself as the body
fn parts<'a>(request: &'a Request) -> Result<(String, &'a [u8]), String> {
    let InvokeBody::Raw(data) = request.body() else { return Err("no file to save".into()) };
    let encoded = request.headers().get("name").and_then(|v| v.to_str().ok()).ok_or("no file name")?;
    let mut bytes = Vec::new();
    let mut rest = encoded.bytes();
    while let Some(b) = rest.next() {
        if b == b'%' {
            let hex = [rest.next().unwrap_or(0), rest.next().unwrap_or(0)];
            bytes.push(std::str::from_utf8(&hex).ok().and_then(|h| u8::from_str_radix(h, 16).ok()).ok_or("bad file name")?);
        } else {
            bytes.push(b);
        }
    }
    let name = String::from_utf8(bytes).map_err(|_| "bad file name")?;
    // a bare name only, never a path
    let name = Path::new(&name).file_name().and_then(|n| n.to_str()).ok_or("bad file name")?.to_string();
    Ok((name, data))
}

/// false if the dialog was closed
#[tauri::command]
pub async fn save_file(app: AppHandle, window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let (name, data) = parts(&request)?;
    let Some(file) = app.dialog().file().set_parent(&window).set_file_name(&name).blocking_save_file() else {
        return Ok(false);
    };
    std::fs::write(file.into_path().map_err(|e| e.to_string())?, data).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn pick_folder(app: AppHandle, window: WebviewWindow) -> Result<bool, String> {
    let folder = app.dialog().file().set_parent(&window).blocking_pick_folder().and_then(|f| f.into_path().ok());
    let picked = folder.is_some();
    *FOLDER.lock().unwrap() = folder;
    Ok(picked)
}

/// into the picked folder, without replacing anything already there
#[tauri::command]
pub async fn save_into(request: Request<'_>) -> Result<(), String> {
    let (name, data) = parts(&request)?;
    let folder = FOLDER.lock().unwrap().clone().ok_or("pick a folder first")?;
    let (stem, ext) = name.rsplit_once('.').unwrap_or((&name, ""));
    let mut path = folder.join(&name);
    let mut n = 2;
    while path.exists() {
        path = folder.join(format!("{stem} ({n}).{ext}"));
        n += 1;
    }
    std::fs::write(path, data).map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct Fingerprint {
    name: String,
    sha256: String,
}

fn sha256(path: &Path) -> std::io::Result<String> {
    let mut file = std::fs::File::open(path)?;
    let mut hash = Sha256::new();
    // piece by piece, so a huge file does not have to fit in memory
    let mut chunk = vec![0; 1 << 20];
    loop {
        let n = file.read(&mut chunk)?;
        if n == 0 {
            break;
        }
        hash.update(&chunk[..n]);
    }
    Ok(hash.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

/// nothing if the dialog was closed
#[tauri::command]
pub async fn hash_file(app: AppHandle, window: WebviewWindow) -> Result<Option<Fingerprint>, String> {
    let Some(file) = app.dialog().file().set_parent(&window).blocking_pick_file() else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let sha256 = sha256(&path).map_err(|e| format!("could not read that file: {e}"))?;
    Ok(Some(Fingerprint { name, sha256 }))
}

#[cfg(test)]
mod tests {
    #[test]
    fn fingerprints_a_file() {
        let path = std::env::temp_dir().join("nordstern-hash-test");
        std::fs::write(&path, "abc").unwrap();
        assert_eq!(super::sha256(&path).unwrap(), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        let _ = std::fs::remove_file(path);
    }
}
