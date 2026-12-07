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
    case "startup_enabled":
      return false;
    case "check_update":
      return { state: "disabled", version: null };
    default:
      return null;
  }
}
