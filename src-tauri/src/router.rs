//! Does the home router answer? Tells a drop at home apart from one further out.

#[cfg(windows)]
fn ask() -> &'static str {
    use windows_sys::Win32::NetworkManagement::IpHelper::{
        GetBestRoute, IcmpCloseHandle, IcmpCreateFile, IcmpSendEcho, ICMP_ECHO_REPLY, MIB_IPFORWARDROW,
    };

    let mut route: MIB_IPFORWARDROW = unsafe { std::mem::zeroed() };
    // the way to 1.1.1.1 starts at the router
    if unsafe { GetBestRoute(u32::from_ne_bytes([1, 1, 1, 1]), 0, &mut route) } != 0 {
        return "none";
    }
    let router = route.dwForwardNextHop;
    // a vpn or a direct modem has no router to ask
    if router == 0 {
        return "unknown";
    }
    let handle = unsafe { IcmpCreateFile() };
    if handle as isize == -1 {
        return "unknown";
    }
    let data = [0u8; 8];
    // u64s keep the reply aligned
    let mut reply = [0u64; 32];
    let answers = unsafe {
        IcmpSendEcho(handle, router, data.as_ptr().cast(), data.len() as u16, std::ptr::null(), reply.as_mut_ptr().cast(), std::mem::size_of_val(&reply) as u32, 1000)
    };
    let ok = answers > 0 && unsafe { (*reply.as_ptr().cast::<ICMP_ECHO_REPLY>()).Status } == 0;
    unsafe { IcmpCloseHandle(handle) };
    if ok { "ok" } else { "silent" }
}

#[cfg(not(windows))]
fn ask() -> &'static str {
    use std::process::Command;
    // `ip route get` prints "1.1.1.1 via <router> dev <card> ..."
    let Ok(route) = Command::new("ip").args(["-4", "route", "get", "1.1.1.1"]).output() else { return "unknown" };
    let text = String::from_utf8_lossy(&route.stdout);
    if !route.status.success() || text.trim().is_empty() {
        return "none";
    }
    let mut words = text.split_whitespace();
    let Some(router) = words.by_ref().skip_while(|w| *w != "via").nth(1) else { return "unknown" };
    // only an address is ever handed to ping
    if router.parse::<std::net::Ipv4Addr>().is_err() {
        return "unknown";
    }
    match Command::new("ping").args(["-c", "1", "-W", "1", router]).output() {
        Ok(out) if out.status.success() => "ok",
        Ok(out) if out.status.code() == Some(1) => "silent",
        _ => "unknown",
    }
}

#[tauri::command(async)]
pub fn router() -> &'static str {
    ask()
}

/// True while something fills the screen, usually a game. Windows reports this itself, nothing is watched or hooked.
#[tauri::command]
pub fn fullscreen() -> bool {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::Shell::SHQueryUserNotificationState;
        let mut state = 0;
        // 2 is a full screen window, 3 is a full screen game
        unsafe { SHQueryUserNotificationState(&mut state) == 0 && (state == 2 || state == 3) }
    }
    #[cfg(not(windows))]
    false
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn asks_the_router() {
        println!("router: {}", super::ask());
    }
}
