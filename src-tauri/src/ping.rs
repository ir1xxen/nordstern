//! Response time to a few parts of the world, using Amazon's public regional servers.

use serde::Serialize;
use std::net::{TcpStream, ToSocketAddrs};
use std::time::{Duration, Instant};

const REGIONS: [&str; 8] = [
    "eu-central-1",
    "eu-west-2",
    "us-east-1",
    "us-west-2",
    "sa-east-1",
    "ap-southeast-1",
    "ap-northeast-1",
    "ap-southeast-2",
];
const TRIES: usize = 8;

#[derive(Serialize, Debug)]
pub struct Ping {
    ms: u32,
    /// average change between one try and the next
    jitter: u32,
    failed: usize,
}

fn summarize(times: &[f64]) -> Option<Ping> {
    if times.is_empty() {
        return None;
    }
    let ms = times.iter().sum::<f64>() / times.len() as f64;
    let steps: Vec<f64> = times.windows(2).map(|w| (w[1] - w[0]).abs()).collect();
    let jitter = steps.iter().sum::<f64>() / steps.len().max(1) as f64;
    Some(Ping { ms: ms.round() as u32, jitter: jitter.round() as u32, failed: TRIES - times.len() })
}

/// None when the region can't be reached at all.
#[tauri::command(async)]
pub fn ping_region(region: String) -> Result<Option<Ping>, String> {
    if !REGIONS.contains(&region.as_str()) {
        return Err("unknown region".into());
    }
    // looked up once so DNS time isn't counted
    let Some(address) = (format!("dynamodb.{region}.amazonaws.com"), 443).to_socket_addrs().ok().and_then(|mut a| a.next()) else {
        return Ok(None);
    };
    let times: Vec<f64> = (0..TRIES)
        .filter_map(|_| {
            let started = Instant::now();
            TcpStream::connect_timeout(&address, Duration::from_millis(1500)).ok()?;
            Some(started.elapsed().as_secs_f64() * 1000.0)
        })
        .collect();
    Ok(summarize(&times))
}

#[cfg(test)]
mod tests {
    #[test]
    fn averages_and_jitter() {
        let p = super::summarize(&[10.0, 20.0, 12.0]).unwrap();
        assert_eq!((p.ms, p.jitter, p.failed), (14, 9, 5));
        assert!(super::summarize(&[]).is_none());
    }
}
