//! Live system readings and process control. Everything here is real data from this PC.

use serde::Serialize;
use std::sync::Mutex;
use sysinfo::{Disks, Networks, Pid, ProcessesToUpdate, System};

pub struct Probe {
    sys: System,
    nets: Networks,
    last: std::time::Instant,
}

impl Probe {
    pub fn new() -> Self {
        let mut sys = System::new();
        sys.refresh_cpu_usage();
        Self {
            sys,
            nets: Networks::new_with_refreshed_list(),
            last: std::time::Instant::now(),
        }
    }

    fn sample(&mut self) -> Sample {
        self.sys.refresh_cpu_usage();
        self.sys.refresh_memory();
        self.sys.refresh_processes(ProcessesToUpdate::All, true);
        self.nets.refresh(true);

        // network counters are "bytes since the previous refresh", so divide by the real interval
        let secs = self.last.elapsed().as_secs_f64().max(0.2);
        self.last = std::time::Instant::now();
        let (mut rx, mut tx) = (0u64, 0u64);
        for (_, n) in self.nets.iter() {
            rx += n.received();
            tx += n.transmitted();
        }

        let cores = self.sys.cpus().len().max(1);
        let processes = self
            .sys
            .processes()
            .values()
            // on Linux threads are listed as processes; skip them
            .filter(|p| p.thread_kind().is_none())
            .map(|p| ProcessInfo {
                pid: p.pid().as_u32(),
                name: p.name().to_string_lossy().into_owned(),
                cpu: p.cpu_usage() / cores as f32,
                memory: p.memory(),
            })
            .collect();

        let disks = Disks::new_with_refreshed_list()
            .iter()
            .filter(|d| d.total_space() > 0)
            .map(|d| DiskInfo {
                mount: d.mount_point().to_string_lossy().into_owned(),
                total: d.total_space(),
                free: d.available_space(),
            })
            .collect();

        Sample {
            cpu: self.sys.global_cpu_usage(),
            memory_used: self.sys.used_memory(),
            memory_total: self.sys.total_memory(),
            down: (rx as f64 / secs) as u64,
            up: (tx as f64 / secs) as u64,
            uptime: System::uptime(),
            disks,
            processes,
        }
    }
}

#[derive(Serialize)]
pub struct DiskInfo {
    mount: String,
    total: u64,
    free: u64,
}

#[derive(Serialize)]
pub struct ProcessInfo {
    pid: u32,
    name: String,
    cpu: f32,
    memory: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sample {
    cpu: f32,
    memory_used: u64,
    memory_total: u64,
    down: u64,
    up: u64,
    uptime: u64,
    disks: Vec<DiskInfo>,
    processes: Vec<ProcessInfo>,
}

#[tauri::command(async)]
pub fn sample(probe: tauri::State<'_, Mutex<Probe>>) -> Result<Sample, String> {
    Ok(probe.lock().map_err(|e| e.to_string())?.sample())
}

/// Ends one process. `name` must still match, so a recycled process id is never killed by mistake.
#[tauri::command(async)]
pub fn end_process(pid: u32, name: String) -> Result<(), String> {
    if pid <= 4 || pid == std::process::id() {
        return Err("This process can't be ended from here.".into());
    }
    let target = Pid::from_u32(pid);
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::Some(&[target]), true);
    let process = sys.process(target).ok_or("That process has already closed.")?;
    if process.name().to_string_lossy() != name {
        return Err("That process has already closed.".into());
    }
    if process.kill() {
        Ok(())
    } else {
        Err(format!("Windows refused to end {name}. It may need administrator rights."))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sample_returns_real_readings() {
        let s = Probe::new().sample();
        assert!(s.memory_total > 0 && s.memory_used <= s.memory_total);
        assert!(!s.disks.is_empty());
        assert!(s.processes.iter().any(|p| p.pid == std::process::id()));
    }

    #[test]
    fn refuses_to_end_itself_or_a_mismatched_name() {
        assert!(end_process(std::process::id(), "x".into()).is_err());
        assert!(end_process(4, "System".into()).is_err());
    }
}
