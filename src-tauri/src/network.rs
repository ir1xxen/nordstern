//! Connection test and "which program is using which port".

use netstat2::{get_sockets_info, AddressFamilyFlags, ProtocolFlags, ProtocolSocketInfo, TcpState};
use serde::Serialize;
use std::collections::HashMap;
use std::net::{SocketAddr, TcpStream};
use std::time::{Duration, Instant};
use sysinfo::{ProcessesToUpdate, System};

/// Time in ms to open a TCP connection to Cloudflare's public resolver; None if it failed.
#[tauri::command(async)]
pub fn latency() -> Option<u32> {
    let addr: SocketAddr = "1.1.1.1:443".parse().ok()?;
    let started = Instant::now();
    TcpStream::connect_timeout(&addr, Duration::from_millis(1500)).ok()?;
    Some(started.elapsed().as_millis() as u32)
}

#[derive(Serialize)]
pub struct PortInfo {
    protocol: &'static str,
    port: u16,
    address: String,
    /// "listening" or the remote end of an established connection
    remote: String,
    pid: u32,
    process: String,
}

/// Listening ports and established TCP connections, with the owning program.
#[tauri::command(async)]
pub fn ports() -> Result<Vec<PortInfo>, String> {
    let sockets = get_sockets_info(
        AddressFamilyFlags::IPV4 | AddressFamilyFlags::IPV6,
        ProtocolFlags::TCP | ProtocolFlags::UDP,
    )
    .map_err(|e| e.to_string())?;

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let names: HashMap<u32, String> = sys
        .processes()
        .iter()
        .map(|(pid, p)| (pid.as_u32(), p.name().to_string_lossy().into_owned()))
        .collect();

    let mut out = Vec::new();
    for socket in sockets {
        let pid = socket.associated_pids.first().copied().unwrap_or(0);
        let (protocol, port, address, remote) = match socket.protocol_socket_info {
            ProtocolSocketInfo::Tcp(t) => {
                let remote = match t.state {
                    TcpState::Listen => "listening".to_string(),
                    TcpState::Established => SocketAddr::new(t.remote_addr, t.remote_port).to_string(),
                    _ => continue,
                };
                ("TCP", t.local_port, t.local_addr.to_string(), remote)
            }
            ProtocolSocketInfo::Udp(u) => ("UDP", u.local_port, u.local_addr.to_string(), "listening".to_string()),
        };
        let process = names.get(&pid).cloned().unwrap_or_else(|| "System".into());
        out.push(PortInfo { protocol, port, address, remote, pid, process });
    }
    out.sort_by(|a, b| a.port.cmp(&b.port).then(a.protocol.cmp(b.protocol)));
    Ok(out)
}

#[cfg(test)]
mod tests {
    #[test]
    fn finds_a_port_we_open() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let found = super::ports().unwrap();
        assert!(found
            .iter()
            .any(|p| p.port == port && p.pid == std::process::id() && p.remote == "listening"));
    }
}
