//! Freedesktop `.desktop` files: the list of apps on Linux and the autostart entries.

use std::path::PathBuf;

/// Value of `key` in the `[Desktop Entry]` section (the first one, not a translated `key[xx]`).
pub fn field(content: &str, key: &str) -> Option<String> {
    let mut inside = false;
    for line in content.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            inside = line == "[Desktop Entry]";
        } else if inside {
            if let Some((k, v)) = line.split_once('=') {
                if k.trim() == key {
                    return Some(v.trim().to_string());
                }
            }
        }
    }
    None
}

pub fn is_true(content: &str, key: &str) -> bool {
    field(content, key).is_some_and(|v| v.eq_ignore_ascii_case("true"))
}

pub fn home() -> Option<PathBuf> {
    std::env::var_os("HOME").map(PathBuf::from)
}

/// `~/.config/autostart`, or wherever XDG_CONFIG_HOME points.
pub fn autostart_dir() -> Option<PathBuf> {
    let config = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| home().map(|h| h.join(".config")))?;
    Some(config.join("autostart"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const ENTRY: &str = "[Desktop Entry]\nName=Thing\nName[de]=Ding\nHidden=true\nExec=thing --x\n[Desktop Action a]\nName=Other\n";

    #[test]
    fn reads_the_main_section_only() {
        assert_eq!(field(ENTRY, "Name").as_deref(), Some("Thing"));
        assert_eq!(field(ENTRY, "Exec").as_deref(), Some("thing --x"));
        assert!(is_true(ENTRY, "Hidden"));
        assert!(!is_true(ENTRY, "NoDisplay"));
    }
}
