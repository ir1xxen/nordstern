import { useState } from "react";
import type { Readings } from "../hooks/useReadings";
import type { Checkup } from "../lib/api";
import { bytes } from "../lib/format";

const GB = 1024 ** 3;
/** part of windows or this app, nothing you'd close before a game */
const IGNORE = /^(system|system idle process|memory compression|registry|dwm\.exe|explorer\.exe|svchost\.exe|csrss\.exe|nova-dynamics.*|nordstern.*|msedgewebview2\.exe)$/i;

function check({ sample, latency }: Readings, checkup: Checkup): string[] {
  if (!sample) return [];
  const out: string[] = [];
  // browsers and launchers run as many processes, so add them up by name
  const apps = new Map<string, { cpu: number; memory: number }>();
  for (const p of sample.processes) {
    if (IGNORE.test(p.name)) continue;
    const a = apps.get(p.name) ?? { cpu: 0, memory: 0 };
    apps.set(p.name, { cpu: a.cpu + p.cpu, memory: a.memory + p.memory });
  }
  const heavy = [...apps].filter(([, a]) => a.cpu > 8 || a.memory > 1.5 * GB).sort((a, b) => b[1].memory - a[1].memory);
  for (const [name, a] of heavy.slice(0, 5)) out.push(`${name} is using ${bytes(a.memory)} and ${a.cpu.toFixed(0)}% of the processor`);
  if (checkup.restart) out.push("windows wants a restart, do it before you play");
  if (checkup.updates) out.push(`${checkup.updates} windows update${checkup.updates === 1 ? "" : "s"} waiting, one could start mid game`);
  for (const d of sample.disks) if (d.free < 15 * GB && d.free / d.total < 0.1) out.push(`drive ${d.mount} has only ${bytes(d.free)} free`);
  const recent = latency.slice(-20);
  const ok = recent.filter((x): x is number => x !== null);
  if (recent.length - ok.length >= 2) out.push("your connection has been dropping");
  else if (ok.length && ok.reduce((a, b) => a + b, 0) / ok.length > 80) out.push("your ping is high right now");
  return out;
}

export default function PlayCheck({ readings, checkup }: { readings: Readings; checkup: Checkup }) {
  const [result, setResult] = useState<string[] | null>(null);

  return (
    <section className="card">
      <div className="toolbar">
        <button onClick={() => setResult(check(readings, checkup))}>before you play</button>
        <span className="muted">checks for things that could get in a game's way</span>
      </div>
      {result?.length === 0 && <p>all clear, go play</p>}
      {result?.map((line) => <p key={line}>{line}</p>)}
    </section>
  );
}
