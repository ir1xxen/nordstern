import { call, type Checkup, type Specs } from "./api";
import { bytes } from "./format";

export interface Status {
  title: string;
  detail: string;
  ok: boolean;
}

const day = (at: number) => new Date(at).toLocaleDateString([], { dateStyle: "medium" });

/** The checkup in plain words. Anything Windows didn't answer is left out. */
export function status({ drives, restart, updates, antivirus, bluescreens, shutdowns }: Checkup): Status[] {
  const out: Status[] = [];
  const sick = drives?.filter((d) => d.health !== "Healthy") ?? [];
  if (drives?.length)
    out.push(
      sick.length
        ? { title: "a drive needs attention", detail: `${sick.map((d) => d.name).join(", ")}. back up your files soon`, ok: false }
        : { title: "your drives report healthy", detail: "", ok: true },
    );
  if (antivirus) {
    const on = antivirus.filter((a) => a.on).map((a) => a.name);
    out.push(on.length ? { title: "antivirus is on", detail: on.join(", "), ok: true } : { title: "no antivirus is on", detail: "open windows security to turn it on", ok: false });
  }
  if (restart !== null) out.push(restart ? { title: "windows is waiting for a restart", detail: "", ok: false } : { title: "no restart pending", detail: "", ok: true });
  if (updates !== null)
    out.push(
      updates
        ? { title: `${updates} windows update${updates === 1 ? "" : "s"} waiting`, detail: "as of the last time windows checked", ok: false }
        : { title: "windows is up to date", detail: "as of the last time windows checked", ok: true },
    );
  if (bluescreens)
    out.push(
      bluescreens.length
        ? { title: `${bluescreens.length} blue screen${bluescreens.length === 1 ? "" : "s"} in the last 30 days`, detail: `latest on ${day(bluescreens[0])}`, ok: false }
        : { title: "no blue screens in the last 30 days", detail: "", ok: true },
    );
  if (shutdowns?.length)
    out.push({
      title: `${shutdowns.length} unexpected shutdown${shutdowns.length === 1 ? "" : "s"} in the last 30 days`,
      detail: `latest on ${day(shutdowns[0])}. power cuts, freezes and holding the power button all count`,
      ok: false,
    });
  return out;
}

/** Plain text to paste to a friend or support. No names of people or the PC, and no app lists. */
export async function report(): Promise<string> {
  const [specs, check] = await Promise.all([call<Specs>("specs"), call<Checkup>("checkup").catch(() => null)]);
  const lines = [
    "NOVA Dynamics report",
    "",
    `system: ${specs.os}`,
    `processor: ${specs.cpu}`,
    `graphics: ${specs.graphics.join(", ")}`,
    `memory: ${bytes(specs.memory)} ${specs.ram.kind}${specs.ram.speed ? ` at ${specs.ram.speed} MT/s` : ""}`,
    `motherboard: ${specs.board}`,
    `BIOS: ${specs.bios}`,
    `screens: ${specs.screens.join(", ")}`,
    ...specs.drives.map((d) => `drive ${d.mount}: ${bytes(d.total)} ${d.kind}`.trim()),
  ];
  if (check) {
    lines.push("", ...status(check).map((s) => `${s.ok ? "ok" : "!!"} ${s.title}${s.detail ? ` (${s.detail})` : ""}`));
    if (check.crashes) lines.push(`app crashes or freezes in the last 30 days: ${check.crashes.length}`);
  }
  try {
    const [speed] = JSON.parse(localStorage.getItem("nova.speed") ?? "[]");
    if (speed) lines.push("", `last speed test: ${speed.down.toFixed(0)} Mbps down, ${speed.up.toFixed(0)} Mbps up (${day(speed.at)})`);
  } catch {
    /* no saved speed test */
  }
  return lines.join("\n");
}
