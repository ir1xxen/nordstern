//! Hardware summary and battery health. Deliberately leaves out computer and user names,
//! because people paste this into chats.

use serde::Serialize;
use sysinfo::{CpuRefreshKind, Disks, MemoryRefreshKind, RefreshKind, System};

#[derive(Serialize, Debug)]
pub struct Battery {
    /// capacity when new and now, in mWh
    design: u64,
    full: u64,
}

#[derive(Serialize, Debug)]
pub struct Drive {
    mount: String,
    /// "SSD", "HDD" or empty when Windows doesn't say
    kind: &'static str,
    total: u64,
}

#[derive(Serialize, Debug, Default)]
pub struct Ram {
    /// "DDR4" and so on, empty when unknown
    kind: &'static str,
    /// MT/s, 0 when unknown
    speed: u16,
    used_slots: usize,
    slots: usize,
}

#[derive(Serialize, Debug)]
pub struct Specs {
    board: String,
    bios: String,
    ghz: f64,
    ram: Ram,
    screens: Vec<String>,
    drives: Vec<Drive>,
    model: String,
    os: String,
    cpu: String,
    cores: usize,
    threads: usize,
    memory: u64,
    graphics: Vec<String>,
    storage: u64,
    battery: Option<Battery>,
}

#[cfg(windows)]
fn graphics() -> Vec<String> {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;
    let class = r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}";
    let Ok(key) = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(class) else {
        return Vec::new();
    };
    let mut out: Vec<String> = key
        .enum_keys()
        .flatten()
        .filter(|n| n.chars().all(|c| c.is_ascii_digit()))
        .filter_map(|n| {
            let adapter = key.open_subkey(n).ok()?;
            let name: String = adapter.get_value("DriverDesc").ok()?;
            match adapter.get_value::<u64, _>("HardwareInformation.qwMemorySize") {
                Ok(bytes) if bytes >= 1 << 30 => Some(format!("{name} ({} GB)", (bytes + (1 << 29)) >> 30)),
                _ => Some(name),
            }
        })
        .collect();
    out.sort();
    out.dedup();
    out
}

#[cfg(windows)]
fn model() -> String {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;
    let Ok(key) = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(r"HARDWARE\DESCRIPTION\System\BIOS") else {
        return String::new();
    };
    let read = |name: &str| key.get_value::<String, _>(name).unwrap_or_default();
    let (maker, product) = (read("SystemManufacturer"), read("SystemProductName"));
    // custom-built PCs report placeholders here; the board name is more useful then
    if product.is_empty() || product.contains("System Product") || product.contains("O.E.M") {
        format!("{} {}", read("BaseBoardManufacturer"), read("BaseBoardProduct"))
    } else {
        format!("{maker} {product}")
    }
}

#[cfg(windows)]
fn bios_value(name: &str) -> String {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;
    RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey(r"HARDWARE\DESCRIPTION\System\BIOS")
        .and_then(|k| k.get_value::<String, _>(name))
        .unwrap_or_default()
        .trim()
        .to_string()
}

/// Reads the memory sticks (type 17 records) out of the SMBIOS table. Serial numbers are skipped.
#[cfg_attr(not(windows), allow(dead_code))]
fn parse_ram(table: &[u8]) -> Ram {
    let mut ram = Ram::default();
    let mut at = 0;
    while at + 4 <= table.len() {
        let (kind, len) = (table[at], table[at + 1] as usize);
        if len < 4 || at + len > table.len() || kind == 127 {
            break;
        }
        let record = &table[at..at + len];
        let word = |o: usize| record.get(o..o + 2).map_or(0, |b| u16::from_le_bytes([b[0], b[1]]));
        if kind == 17 {
            ram.slots += 1;
            if word(0x0C) != 0 {
                ram.used_slots += 1;
                ram.kind = match record.get(0x12) {
                    Some(0x18) => "DDR3",
                    Some(0x1A) => "DDR4",
                    Some(0x1E) => "LPDDR4",
                    Some(0x22) => "DDR5",
                    Some(0x23) => "LPDDR5",
                    _ => "",
                };
                // configured speed, falling back to the rated one
                ram.speed = if word(0x20) != 0 { word(0x20) } else { word(0x15) };
            }
        }
        // text strings follow each record and end with a double zero
        at += len;
        while at + 1 < table.len() && (table[at] != 0 || table[at + 1] != 0) {
            at += 1;
        }
        at += 2;
    }
    ram
}

#[cfg(windows)]
fn ram() -> Ram {
    use windows_sys::Win32::System::SystemInformation::GetSystemFirmwareTable;
    const SMBIOS: u32 = u32::from_be_bytes(*b"RSMB");
    let size = unsafe { GetSystemFirmwareTable(SMBIOS, 0, std::ptr::null_mut(), 0) };
    let mut buffer = vec![0u8; size as usize];
    let got = unsafe { GetSystemFirmwareTable(SMBIOS, 0, buffer.as_mut_ptr(), size) };
    // the first 8 bytes are a header before the records
    if got == 0 || got > size || got < 8 {
        return Ram::default();
    }
    parse_ram(&buffer[8..got as usize])
}

#[cfg(windows)]
fn screens() -> Vec<String> {
    use windows_sys::Win32::Graphics::Gdi::{EnumDisplayDevicesW, EnumDisplaySettingsW, DEVMODEW, DISPLAY_DEVICEW, ENUM_CURRENT_SETTINGS};
    const ON_DESKTOP: u32 = 1;
    let mut out = Vec::new();
    for index in 0.. {
        let mut device: DISPLAY_DEVICEW = unsafe { std::mem::zeroed() };
        device.cb = std::mem::size_of::<DISPLAY_DEVICEW>() as u32;
        if unsafe { EnumDisplayDevicesW(std::ptr::null(), index, &mut device, 0) } == 0 {
            break;
        }
        if device.StateFlags & ON_DESKTOP == 0 {
            continue;
        }
        let mut mode: DEVMODEW = unsafe { std::mem::zeroed() };
        mode.dmSize = std::mem::size_of::<DEVMODEW>() as u16;
        if unsafe { EnumDisplaySettingsW(device.DeviceName.as_ptr(), ENUM_CURRENT_SETTINGS, &mut mode) } != 0 {
            out.push(format!("{} × {} at {} Hz", mode.dmPelsWidth, mode.dmPelsHeight, mode.dmDisplayFrequency));
        }
    }
    out
}

/// First number inside `<tag>…</tag>`.
#[cfg_attr(not(windows), allow(dead_code))]
fn tag(xml: &str, name: &str) -> Option<u64> {
    let start = xml.find(&format!("<{name}>"))? + name.len() + 2;
    let end = start + xml[start..].find('<')?;
    xml[start..end].trim().parse().ok()
}

#[cfg(windows)]
fn battery() -> Option<Battery> {
    use std::os::windows::process::CommandExt;
    const NO_WINDOW: u32 = 0x0800_0000;
    let path = std::env::temp_dir().join(format!("nova-battery-{}.xml", std::process::id()));
    let status = std::process::Command::new("powercfg")
        .args(["/batteryreport", "/xml", "/output"])
        .arg(&path)
        .creation_flags(NO_WINDOW)
        .output()
        .ok()?
        .status;
    let xml = std::fs::read_to_string(&path).ok();
    let _ = std::fs::remove_file(&path);
    let xml = xml.filter(|_| status.success())?;
    let (design, full) = (tag(&xml, "DesignCapacity")?, tag(&xml, "FullChargeCapacity")?);
    (design > 0 && full > 0).then_some(Battery { design, full })
}

// Everything below reads Linux's own files (/sys, /proc) and a few standard tools. On other
// systems the paths and tools don't exist, so each answer is simply empty.

#[cfg(not(windows))]
fn read(path: impl AsRef<std::path::Path>) -> String {
    std::fs::read_to_string(path).map(|s| s.trim().to_string()).unwrap_or_default()
}

/// Text inside the first `[...]`.
#[cfg(not(windows))]
fn bracket(text: &str) -> Option<&str> {
    text.split_once('[')?.1.split_once(']').map(|(inner, _)| inner)
}

#[cfg(not(windows))]
fn graphics() -> Vec<String> {
    // `lspci -mm` quotes each field: slot "class" "vendor" "device" ...
    let Ok(out) = std::process::Command::new("lspci").arg("-mm").output() else { return Vec::new() };
    let mut cards: Vec<String> = String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter_map(|line| {
            let fields: Vec<&str> = line.split('"').skip(1).step_by(2).collect();
            let [class, vendor, device, ..] = fields[..] else { return None };
            let is_card = ["VGA", "3D controller", "Display controller"].iter().any(|c| class.contains(c));
            // "Navi 21 [Radeon RX 6800]" -> "AMD Radeon RX 6800": the marketing name is in the brackets
            let brand = bracket(vendor).map(|b| b.split('/').next().unwrap_or(b)).unwrap_or_else(|| vendor.split_whitespace().next().unwrap_or(vendor));
            let model = bracket(device).unwrap_or(device);
            is_card.then(|| format!("{brand} {model}"))
        })
        .collect();
    cards.sort();
    cards.dedup();
    cards
}

#[cfg(not(windows))]
fn model() -> String {
    let (vendor, name) = (read("/sys/class/dmi/id/sys_vendor"), read("/sys/class/dmi/id/product_name"));
    if name.contains(&vendor) { name } else { format!("{vendor} {name}") }
}

#[cfg(not(windows))]
fn bios_value(key: &str) -> String {
    let file = match key {
        "BaseBoardManufacturer" => "board_vendor",
        "BaseBoardProduct" => "board_name",
        "BIOSVersion" => "bios_version",
        "BIOSReleaseDate" => "bios_date",
        _ => return String::new(),
    };
    read(format!("/sys/class/dmi/id/{file}"))
}

/// Memory type and slots need root (dmidecode), so Linux leaves them unknown.
#[cfg(not(windows))]
fn ram() -> Ram {
    Ram::default()
}

#[cfg(not(windows))]
fn screens() -> Vec<String> {
    let Ok(cards) = std::fs::read_dir("/sys/class/drm") else { return Vec::new() };
    let mut out: Vec<String> = cards
        .flatten()
        .filter(|c| read(c.path().join("status")) == "connected")
        // the first mode listed is the one the screen prefers
        .filter_map(|c| read(c.path().join("modes")).lines().next().map(|m| m.replace('x', " × ")))
        .collect();
    out.sort();
    out
}

#[cfg(not(windows))]
fn battery() -> Option<Battery> {
    let entries = std::fs::read_dir("/sys/class/power_supply").ok()?;
    for entry in entries.flatten() {
        let dir = entry.path();
        if read(dir.join("type")) != "Battery" {
            continue;
        }
        let num = |name: &str| read(dir.join(name)).parse::<u64>().ok().filter(|&n| n > 0);
        // energy is in µWh; some batteries report charge in µAh instead
        let (design, full) = match (num("energy_full_design"), num("energy_full")) {
            (Some(d), Some(f)) => (d / 1000, f / 1000),
            _ => {
                let volts = num("voltage_min_design")?;
                (num("charge_full_design")? * volts / 1_000_000_000, num("charge_full")? * volts / 1_000_000_000)
            }
        };
        return Some(Battery { design, full });
    }
    None
}

#[tauri::command(async)]
pub fn specs() -> Specs {
    let sys = System::new_with_specifics(
        RefreshKind::nothing()
            .with_cpu(CpuRefreshKind::everything())
            .with_memory(MemoryRefreshKind::everything()),
    );
    let all = Disks::new_with_refreshed_list();
    let mut disks: Vec<_> = all.iter().collect();
    // subvolumes and bind mounts list one device several times (not on Windows, where names are labels)
    if !cfg!(windows) {
        let mut seen = std::collections::HashSet::new();
        disks.retain(|d| d.name().is_empty() || seen.insert((d.name().to_owned(), d.total_space())));
    }
    Specs {
        board: format!("{} {}", bios_value("BaseBoardManufacturer"), bios_value("BaseBoardProduct")).trim().to_string(),
        bios: format!("{} {}", bios_value("BIOSVersion"), bios_value("BIOSReleaseDate")).trim().to_string(),
        ghz: sys.cpus().first().map_or(0.0, |c| c.frequency() as f64 / 1000.0),
        ram: ram(),
        screens: screens(),
        drives: disks
            .iter()
            .map(|d| Drive {
                mount: d.mount_point().to_string_lossy().into_owned(),
                kind: match d.kind() {
                    sysinfo::DiskKind::SSD => "SSD",
                    sysinfo::DiskKind::HDD => "HDD",
                    _ => "",
                },
                total: d.total_space(),
            })
            .collect(),
        model: model().trim().to_string(),
        os: System::long_os_version().unwrap_or_default(),
        cpu: sys.cpus().first().map(|c| c.brand().trim().to_string()).unwrap_or_default(),
        cores: sys.physical_core_count().unwrap_or(0),
        threads: sys.cpus().len(),
        memory: sys.total_memory(),
        graphics: graphics(),
        storage: disks.iter().map(|d| d.total_space()).sum(),
        battery: battery(),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_this_pc() {
        let s = super::specs();
        println!("{s:?}");
        assert!(!s.cpu.is_empty() && s.memory > 0);
    }

    #[test]
    fn parses_memory_sticks() {
        let mut stick = vec![0u8; 0x22];
        (stick[0], stick[1], stick[0x0D], stick[0x12]) = (17, 0x22, 0x40, 0x1A);
        stick[0x20..0x22].copy_from_slice(&3200u16.to_le_bytes());
        let mut empty = vec![0u8; 0x22];
        (empty[0], empty[1]) = (17, 0x22);
        let table = [stick, vec![0, 0], empty, vec![0, 0]].concat();
        let ram = super::parse_ram(&table);
        assert_eq!((ram.kind, ram.speed, ram.used_slots, ram.slots), ("DDR4", 3200, 1, 2));
    }

    #[test]
    fn parses_battery_numbers() {
        let xml = "<Battery><DesignCapacity>50000</DesignCapacity><FullChargeCapacity>41000</FullChargeCapacity></Battery>";
        assert_eq!(super::tag(xml, "DesignCapacity"), Some(50000));
        assert_eq!(super::tag(xml, "FullChargeCapacity"), Some(41000));
        assert_eq!(super::tag(xml, "Missing"), None);
    }
}
