/** Placeholder responses for working on the UI in a browser. Excluded from release builds. */
const GB = 1024 ** 3;
const r = (a: number, b: number) => a + Math.random() * (b - a);
const names = ["chrome.exe", "Code.exe", "explorer.exe", "Discord.exe", "Spotify.exe", "svchost.exe", "node.exe", "MsMpEng.exe"];

export function fake(command: string, args?: Record<string, unknown>): unknown {
  switch (command) {
    case "sample":
      return {
        cpu: r(8, 30),
        memoryUsed: r(9, 10) * GB,
        memoryTotal: 16 * GB,
        down: r(0, 4e6),
        up: r(0, 3e5),
        uptime: 190_000,
        disks: [
          { mount: "C:\\", total: 953 * GB, free: 61 * GB },
          { mount: "D:\\", total: 1863 * GB, free: 1200 * GB },
        ],
        processes: names.map((name, i) => ({ pid: 1000 + i * 4, name, cpu: r(0, 9 - i), memory: (8 - i) * 0.21 * GB })),
      };
    case "latency":
      return Math.round(r(11, 24));
    case "ports":
      return [
        { protocol: "TCP", port: 135, address: "0.0.0.0", remote: "listening", pid: 1100, process: "svchost.exe" },
        { protocol: "TCP", port: 1420, address: "127.0.0.1", remote: "listening", pid: 1024, process: "node.exe" },
        { protocol: "TCP", port: 52110, address: "10.0.0.5", remote: "142.250.1.1:443", pid: 1000, process: "chrome.exe" },
      ];
    case "home_folder":
      return "C:\\Users\\you";
    case "scan_folder": {
      const path = String(args?.path);
      const entries = ["Videos", "Downloads", "AppData", "Pictures", "notes.txt"].map((name, i) => ({
        name,
        path: `${path.replace(/\\$/, "")}\\${name}`,
        size: (40 / (i + 1) ** 2) * GB,
        folder: i < 4,
      }));
      return { path, entries, total: entries.reduce((s, e) => s + e.size, 0), skipped: 2 };
    }
    case "speed_down":
      return r(200, 500);
    case "speed_up":
      return r(20, 90);
    case "startup_items":
      return [
        { source: "user", name: "Discord", command: "C:\Apps\Discord\Update.exe --processStart Discord.exe", enabled: true, editable: true },
        { source: "user", name: "Spotify", command: "C:\Apps\Spotify\Spotify.exe", enabled: false, editable: true },
        { source: "machine", name: "SecurityHealth", command: "%windir%\system32\SecurityHealthSystray.exe", enabled: true, editable: false },
      ];
    case "specs":
      return { board: "Example Board", bios: "1.20 01/15/2026", ghz: 3.4, ram: { kind: "DDR5", speed: 5600, used_slots: 2, slots: 4 }, screens: ["2560 × 1440 at 165 Hz", "1920 × 1080 at 60 Hz"], drives: [{ mount: "C:\\", kind: "SSD", total: 953 * GB }], model: "Example Laptop 14", os: "Windows 11 Home", cpu: "Example CPU", cores: 8, threads: 16, memory: 16 * GB, graphics: ["Example Graphics"], storage: 953 * GB, battery: { design: 60000, full: 51000 } };
    case "checkup":
      return {
        drives: [{ name: "Example SSD 1TB", kind: "SSD", health: "Healthy" }],
        restart: false,
        updates: 2,
        antivirus: [{ name: "Windows Defender", on: true }],
        bluescreens: [{ at: Date.now() - 5 * 86400_000, code: 0x101 }],
        changes: [{ at: Date.now() - 2 * 86400_000, kind: "program", name: "Example Game" }, { at: Date.now() - 4 * 86400_000, kind: "driver", name: "ExampleDriver" }],
        shutdowns: [Date.now() - 3 * 86400_000],
        crashes: [{ at: Date.now() - 86400_000, app: "example.exe", froze: false }],
      };
    case "ping_region":
      return { ms: Math.round(r(20, 200)), jitter: Math.round(r(1, 6)), failed: 0 };
    case "gpu_temps":
      return [{ name: "Example Graphics", celsius: Math.round(r(42, 48)) }];
    case "wifi":
      return { name: "Example network", signal: 82, channel: 36, mbps: 866 };
    case "wifi_password":
      return "example-password";
    case "installed_apps":
      return [
        { name: "Example Game", publisher: "Example Studio", size: 64 * GB },
        { name: "Example Editor", publisher: "Example Inc", size: 1.2 * GB },
        { name: "Tiny Tool", publisher: "", size: null },
      ];
    case "startup_enabled":
      return false;
    case "check_update":
      return { state: "disabled", version: null };
    default:
      return null;
  }
}
