//! Speed test against Cloudflare's public test endpoints. Runs only when the user asks.

use std::io::Read;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

const RUN: Duration = Duration::from_secs(5);
const STREAMS: usize = 4;

/// Runs `one` on a few threads for a fixed time and turns the bytes moved into megabits per second.
fn measure(one: impl Fn(&ureq::Agent, &AtomicU64, Instant) -> Result<(), String> + Sync) -> Result<f64, String> {
    let agent = ureq::AgentBuilder::new()
        .https_only(true)
        .timeout_connect(Duration::from_secs(8))
        .timeout_read(Duration::from_secs(10))
        .build();
    let moved = AtomicU64::new(0);
    let started = Instant::now();
    let error = std::thread::scope(|s| {
        let threads: Vec<_> = (0..STREAMS)
            .map(|_| {
                s.spawn(|| {
                    while started.elapsed() < RUN {
                        one(&agent, &moved, started)?;
                    }
                    Ok::<(), String>(())
                })
            })
            .collect();
        threads.into_iter().filter_map(|t| t.join().ok()?.err()).next()
    });
    let bytes = moved.load(Ordering::Relaxed);
    match error {
        Some(e) if bytes == 0 => Err(e),
        _ => Ok(bytes as f64 * 8.0 / started.elapsed().as_secs_f64() / 1e6),
    }
}

fn download() -> Result<f64, String> {
    measure(|agent, moved, started| {
        let mut body = agent
            .get("https://speed.cloudflare.com/__down?bytes=25000000")
            .call()
            .map_err(|e| e.to_string())?
            .into_reader();
        let mut buf = [0u8; 64 * 1024];
        while started.elapsed() < RUN {
            let n = body.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            moved.fetch_add(n as u64, Ordering::Relaxed);
        }
        Ok(())
    })
}

fn upload() -> Result<f64, String> {
    let chunk = vec![0u8; 1_000_000];
    measure(move |agent, moved, _| {
        agent
            .post("https://speed.cloudflare.com/__up")
            .send_bytes(&chunk)
            .map_err(|e| e.to_string())?;
        moved.fetch_add(chunk.len() as u64, Ordering::Relaxed);
        Ok(())
    })
}

#[tauri::command]
pub async fn speed_down() -> Result<f64, String> {
    tauri::async_runtime::spawn_blocking(download).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn speed_up() -> Result<f64, String> {
    tauri::async_runtime::spawn_blocking(upload).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "uses real bandwidth"]
    fn measures_something() {
        let down = super::download().unwrap();
        let up = super::upload().unwrap();
        println!("down {down:.0} Mbps, up {up:.0} Mbps");
        assert!(down > 0.0 && up > 0.0);
    }
}
