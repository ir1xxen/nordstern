//! The Wi-Fi network this PC is on, through the Windows WLAN API. The password is read only
//! when the user asks to see it, and is never stored or sent anywhere.

use serde::Serialize;

#[derive(Serialize, Debug)]
pub struct Wifi {
    name: String,
    signal: u32,
    channel: Option<u32>,
    mbps: u32,
}

/// Text between `<tag>` and `</tag>`, with XML escapes undone.
#[cfg_attr(not(windows), allow(dead_code))]
fn tag(xml: &str, name: &str) -> Option<String> {
    let start = xml.find(&format!("<{name}>"))? + name.len() + 2;
    let end = start + xml[start..].find(&format!("</{name}>"))?;
    Some(
        xml[start..end]
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&apos;", "'")
            .replace("&amp;", "&"),
    )
}

#[cfg(windows)]
mod imp {
    use super::{tag, Wifi};
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};
    use windows_sys::core::GUID;
    use windows_sys::Win32::Foundation::HANDLE;
    use windows_sys::Win32::NetworkManagement::WiFi::*;

    struct Session(HANDLE);
    impl Drop for Session {
        fn drop(&mut self) {
            // SAFETY: opened by WlanOpenHandle and closed exactly once.
            unsafe { WlanCloseHandle(self.0, null()) };
        }
    }

    /// Runs `f` with the first connected interface and its connection details.
    fn connected<T>(f: impl FnOnce(HANDLE, &GUID, &WLAN_CONNECTION_ATTRIBUTES) -> T) -> Option<T> {
        // SAFETY: pointers come from the WLAN API, are checked for success and freed with WlanFreeMemory.
        unsafe {
            let mut version = 0;
            let mut handle: HANDLE = std::mem::zeroed();
            if WlanOpenHandle(2, null(), &mut version, &mut handle) != 0 {
                return None;
            }
            let session = Session(handle);
            let mut list: *mut WLAN_INTERFACE_INFO_LIST = null_mut();
            if WlanEnumInterfaces(session.0, null(), &mut list) != 0 {
                return None;
            }
            let interfaces = std::slice::from_raw_parts((*list).InterfaceInfo.as_ptr(), (*list).dwNumberOfItems as usize);
            let mut result = None;
            let mut f = Some(f);
            for i in interfaces {
                let mut size = 0;
                let mut data: *mut c_void = null_mut();
                let code = WlanQueryInterface(session.0, &i.InterfaceGuid, wlan_intf_opcode_current_connection, null(), &mut size, &mut data, null_mut());
                if code != 0 {
                    continue;
                }
                let attributes = &*(data as *const WLAN_CONNECTION_ATTRIBUTES);
                if attributes.isState == wlan_interface_state_connected {
                    result = f.take().map(|f| f(session.0, &i.InterfaceGuid, attributes));
                }
                WlanFreeMemory(data);
                if result.is_some() {
                    break;
                }
            }
            WlanFreeMemory(list as *const c_void);
            result
        }
    }

    unsafe fn channel(handle: HANDLE, guid: &GUID) -> Option<u32> {
        let mut size = 0;
        let mut data: *mut c_void = null_mut();
        if WlanQueryInterface(handle, guid, wlan_intf_opcode_channel_number, null(), &mut size, &mut data, null_mut()) != 0 {
            return None;
        }
        let value = *(data as *const u32);
        WlanFreeMemory(data);
        Some(value)
    }

    pub fn current() -> Option<Wifi> {
        connected(|handle, guid, a| {
            let assoc = &a.wlanAssociationAttributes;
            let length = (assoc.dot11Ssid.uSSIDLength as usize).min(assoc.dot11Ssid.ucSSID.len());
            Wifi {
                name: String::from_utf8_lossy(&assoc.dot11Ssid.ucSSID[..length]).into_owned(),
                signal: assoc.wlanSignalQuality,
                // SAFETY: handle and guid are live inside `connected`.
                channel: unsafe { channel(handle, guid) },
                mbps: assoc.ulRxRate / 1000,
            }
        })
    }

    pub fn password() -> Result<String, String> {
        let xml = connected(|handle, guid, a| {
            // SAFETY: strProfileName is a null-terminated buffer; the returned string is freed.
            unsafe {
                let mut xml: windows_sys::core::PWSTR = null_mut();
                let mut flags = WLAN_PROFILE_GET_PLAINTEXT_KEY;
                let mut access = 0;
                if WlanGetProfile(handle, guid, a.strProfileName.as_ptr(), null(), &mut xml, &mut flags, &mut access) != 0 {
                    return None;
                }
                let mut length = 0;
                while *xml.add(length) != 0 {
                    length += 1;
                }
                let text = String::from_utf16_lossy(std::slice::from_raw_parts(xml, length));
                WlanFreeMemory(xml as *const c_void);
                Some(text)
            }
        })
        .flatten()
        .ok_or("couldn't read the saved network")?;
        if tag(&xml, "protected").as_deref() == Some("true") {
            return Err("windows only shows this password to administrators".into());
        }
        tag(&xml, "keyMaterial").ok_or_else(|| "this network has no saved password".into())
    }
}

#[cfg(not(windows))]
mod imp {
    //! Asks NetworkManager (`nmcli`), which most desktop distros use. Without it there is
    //! simply no Wi-Fi reading.
    use super::Wifi;
    use std::process::Command;

    /// Splits one line of `nmcli -t` output; colons inside a value are escaped as `\:`.
    pub fn split(line: &str) -> Vec<String> {
        let mut out = vec![String::new()];
        let mut chars = line.chars();
        while let Some(c) = chars.next() {
            match c {
                '\\' => out.last_mut().unwrap().extend(chars.next()),
                ':' => out.push(String::new()),
                c => out.last_mut().unwrap().push(c),
            }
        }
        out
    }

    fn nmcli(args: &[&str]) -> Option<String> {
        let out = Command::new("nmcli").args(args).output().ok()?;
        out.status.success().then(|| String::from_utf8_lossy(&out.stdout).into_owned())
    }

    pub fn current() -> Option<Wifi> {
        let text = nmcli(&["-t", "-f", "ACTIVE,SSID,SIGNAL,CHAN,RATE", "device", "wifi", "list", "--rescan", "no"])?;
        let fields = text.lines().map(split).find(|f| f.len() >= 5 && f[0] == "yes")?;
        Some(Wifi {
            name: fields[1].clone(),
            signal: fields[2].parse().unwrap_or(0),
            channel: fields[3].parse().ok(),
            // "270 Mbit/s"
            mbps: fields[4].split_whitespace().next().and_then(|n| n.parse().ok()).unwrap_or(0),
        })
    }

    pub fn password() -> Result<String, String> {
        let name = current().ok_or("not connected to wi-fi")?.name;
        // the saved connection is usually named after the network
        let text = nmcli(&["-s", "-g", "802-11-wireless-security.psk", "connection", "show", "id", &name])
            .ok_or("couldn't read the saved password. it may need your permission")?;
        let password = text.trim_end_matches('\n');
        if password.is_empty() {
            Err("this network has no saved password".into())
        } else {
            Ok(password.to_string())
        }
    }

    #[cfg(test)]
    mod tests {
        #[test]
        fn splits_escaped_colons() {
            assert_eq!(super::split(r"yes:My\:Net:80:6:270 Mbit/s"), ["yes", "My:Net", "80", "6", "270 Mbit/s"]);
        }
    }
}

#[tauri::command(async)]
pub fn wifi() -> Option<Wifi> {
    imp::current()
}

#[tauri::command(async)]
pub fn wifi_password() -> Result<String, String> {
    imp::password()
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_profile_xml() {
        let xml = "<sharedKey><protected>false</protected><keyMaterial>a&amp;b&lt;c</keyMaterial></sharedKey>";
        assert_eq!(super::tag(xml, "keyMaterial").unwrap(), "a&b<c");
        assert_eq!(super::tag(xml, "protected").unwrap(), "false");
    }

    #[test]
    fn query_does_not_crash() {
        println!("wifi connected: {}", super::wifi().is_some());
    }
}
