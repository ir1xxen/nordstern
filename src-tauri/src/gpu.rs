//! Graphics card temperature through the Windows display kernel interface (what Task Manager
//! shows). No driver of our own, no administrator rights, nothing touches other processes.

use serde::Serialize;

#[derive(Serialize, Debug)]
pub struct Gpu {
    name: String,
    celsius: f32,
}

#[cfg(windows)]
mod imp {
    use super::Gpu;
    use std::ffi::c_void;
    use std::mem::{size_of, zeroed};

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct AdapterInfo {
        handle: u32,
        luid_low: u32,
        luid_high: i32,
        sources: u32,
        precise_present: i32,
    }
    #[repr(C)]
    struct EnumAdapters {
        count: u32,
        adapters: *mut AdapterInfo,
    }
    #[repr(C)]
    struct Query {
        handle: u32,
        kind: u32,
        data: *mut c_void,
        size: u32,
    }
    #[repr(C)]
    struct PerfData {
        index: u32,
        memory_frequency: u64,
        max_memory_frequency: u64,
        max_memory_frequency_oc: u64,
        memory_bandwidth: u64,
        pcie_bandwidth: u64,
        fan_rpm: u32,
        power: u32,
        /// tenths of a degree Celsius
        temperature: u32,
        power_state_override: u8,
    }
    #[repr(C)]
    struct RegistryInfo {
        adapter: [u16; 260],
        bios: [u16; 260],
        dac: [u16; 260],
        chip: [u16; 260],
    }

    const REGISTRY_INFO: u32 = 8;
    const PERF_DATA: u32 = 62;

    #[link(name = "gdi32")]
    extern "system" {
        fn D3DKMTEnumAdapters2(args: *mut EnumAdapters) -> i32;
        fn D3DKMTQueryAdapterInfo(args: *mut Query) -> i32;
        fn D3DKMTCloseAdapter(handle: *const u32) -> i32;
    }

    /// # Safety
    /// `T` must be the plain-data structure Windows expects for `kind`.
    unsafe fn query<T>(handle: u32, kind: u32) -> Option<T> {
        let mut data: T = zeroed();
        let mut q = Query { handle, kind, data: &mut data as *mut T as *mut c_void, size: size_of::<T>() as u32 };
        (D3DKMTQueryAdapterInfo(&mut q) >= 0).then_some(data)
    }

    pub fn read() -> Vec<Gpu> {
        let mut out: Vec<Gpu> = Vec::new();
        // SAFETY: the array outlives both calls, and every returned handle is closed once.
        unsafe {
            let mut list: [AdapterInfo; 16] = zeroed();
            let mut args = EnumAdapters { count: list.len() as u32, adapters: list.as_mut_ptr() };
            if D3DKMTEnumAdapters2(&mut args) < 0 {
                return out;
            }
            for a in &list[..(args.count as usize).min(list.len())] {
                let perf = query::<PerfData>(a.handle, PERF_DATA);
                let info = query::<RegistryInfo>(a.handle, REGISTRY_INFO);
                D3DKMTCloseAdapter(&a.handle);
                let (Some(perf), Some(info)) = (perf, info) else { continue };
                let celsius = perf.temperature as f32 / 10.0;
                if !(1.0..150.0).contains(&celsius) {
                    continue;
                }
                let end = info.adapter.iter().position(|&c| c == 0).unwrap_or(info.adapter.len());
                let name = String::from_utf16_lossy(&info.adapter[..end]);
                if !out.iter().any(|g| g.name == name) {
                    out.push(Gpu { name, celsius });
                }
            }
        }
        out
    }
}

#[cfg(not(windows))]
mod imp {
    use super::Gpu;

    /// NVIDIA's own driver doesn't expose a sensor file, its tool is the way to ask.
    fn nvidia() -> Vec<Gpu> {
        let Ok(out) = std::process::Command::new("nvidia-smi")
            .args(["--query-gpu=name,temperature.gpu", "--format=csv,noheader,nounits"])
            .output()
        else {
            return Vec::new();
        };
        String::from_utf8_lossy(&out.stdout)
            .lines()
            .filter_map(|line| {
                let (name, celsius) = line.rsplit_once(',')?;
                Some(Gpu { name: name.trim().to_string(), celsius: celsius.trim().parse().ok()? })
            })
            .collect()
    }

    /// amdgpu, nouveau and intel cards publish a temperature next to their drm device.
    fn hwmon() -> Vec<Gpu> {
        let Ok(cards) = std::fs::read_dir("/sys/class/drm") else { return Vec::new() };
        let mut out = Vec::new();
        for card in cards.flatten() {
            let file = card.file_name().to_string_lossy().into_owned();
            // "card0" is a card, "card0-HDMI-A-1" is one of its ports
            if !file.starts_with("card") || file.contains('-') {
                continue;
            }
            let Ok(sensors) = std::fs::read_dir(card.path().join("device/hwmon")) else { continue };
            for sensor in sensors.flatten() {
                let read = |name: &str| std::fs::read_to_string(sensor.path().join(name)).unwrap_or_default().trim().to_string();
                if let Ok(milli) = read("temp1_input").parse::<f32>() {
                    out.push(Gpu { name: read("name"), celsius: milli / 1000.0 });
                }
            }
        }
        out
    }

    pub fn read() -> Vec<super::Gpu> {
        let mut out = nvidia();
        out.extend(hwmon());
        out
    }
}

#[tauri::command(async)]
pub fn gpu_temps() -> Vec<Gpu> {
    imp::read()
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_without_crashing() {
        println!("{:?}", super::gpu_temps());
    }
}
