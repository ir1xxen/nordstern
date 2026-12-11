//! Folder size scan. Read-only: nothing here modifies or deletes files.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

/// Bumped by every new scan or cancel, which makes older scans stop.
static GENERATION: AtomicU64 = AtomicU64::new(0);

#[derive(Serialize)]
pub struct Entry {
    name: String,
    path: String,
    size: u64,
    folder: bool,
}

#[derive(Serialize)]
pub struct Scan {
    path: String,
    entries: Vec<Entry>,
    total: u64,
    /// folders that could not be read (usually permissions)
    skipped: u64,
}

/// Size of everything below `root`. Links and junctions are not followed.
fn folder_size(root: PathBuf, generation: u64, skipped: &mut u64) -> Option<u64> {
    let mut total = 0;
    let mut stack = vec![root];
    while let Some(dir) = stack.pop() {
        if GENERATION.load(Ordering::Relaxed) != generation {
            return None;
        }
        let Ok(read) = fs::read_dir(&dir) else {
            *skipped += 1;
            continue;
        };
        for entry in read.flatten() {
            let Ok(meta) = entry.metadata() else { continue };
            if meta.is_symlink() {
                continue;
            }
            if meta.is_dir() {
                stack.push(entry.path());
            } else {
                total += meta.len();
            }
        }
    }
    Some(total)
}

fn scan(path: &Path) -> Result<Scan, String> {
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let read = fs::read_dir(path).map_err(|e| format!("can't open this folder: {e}"))?;
    let mut entries = Vec::new();
    let mut skipped = 0;
    for item in read.flatten() {
        let Ok(meta) = item.metadata() else { continue };
        if meta.is_symlink() {
            continue;
        }
        let size = if meta.is_dir() {
            folder_size(item.path(), generation, &mut skipped).ok_or("cancelled")?
        } else {
            meta.len()
        };
        entries.push(Entry {
            name: item.file_name().to_string_lossy().into_owned(),
            path: item.path().to_string_lossy().into_owned(),
            size,
            folder: meta.is_dir(),
        });
    }
    entries.sort_by(|a, b| b.size.cmp(&a.size));
    let total = entries.iter().map(|e| e.size).sum();
    entries.truncate(200);
    Ok(Scan { path: path.to_string_lossy().into_owned(), entries, total, skipped })
}

#[tauri::command]
pub async fn scan_folder(path: String) -> Result<Scan, String> {
    tauri::async_runtime::spawn_blocking(move || scan(Path::new(&path)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn cancel_scan() {
    GENERATION.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
pub fn home_folder() -> Option<String> {
    std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")).ok()
}

/// Opens a folder in Explorer. Only folders are accepted, so nothing can be launched this way.
#[tauri::command]
pub fn open_folder(path: String) -> Result<(), String> {
    if !Path::new(&path).is_dir() {
        return Err("not a folder".into());
    }
    #[cfg(windows)]
    let opener = "explorer";
    #[cfg(not(windows))]
    let opener = "xdg-open";
    let child = std::process::Command::new(opener).arg(path).spawn().map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    std::thread::spawn(move || {
        let mut child = child;
        let _ = child.wait();
    });
    #[cfg(windows)]
    drop(child);
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    fn adds_up_nested_sizes_largest_first() {
        let root = std::env::temp_dir().join(format!("nova-scan-test-{}", std::process::id()));
        std::fs::create_dir_all(root.join("big/inner")).unwrap();
        std::fs::write(root.join("big/inner/a"), vec![0u8; 3000]).unwrap();
        std::fs::write(root.join("small"), vec![0u8; 10]).unwrap();
        let result = super::scan(&root).unwrap();
        std::fs::remove_dir_all(&root).unwrap();
        assert_eq!(result.total, 3010);
        assert_eq!(result.entries[0].name, "big");
        assert!(result.entries[0].folder);
    }
}
