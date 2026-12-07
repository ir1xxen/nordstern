import type { Sample } from "./api";
import { bytes } from "./format";

export interface Verdict {
  title: string;
  detail: string;
}

const GB = 1024 ** 3;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/** Adds up processes sharing a name (browsers run dozens). */
function byName(samples: Sample[], value: "cpu" | "memory"): [string, number] | undefined {
  const total = new Map<string, number>();
  for (const s of samples) for (const p of s.processes) total.set(p.name, (total.get(p.name) ?? 0) + p[value] / samples.length);
  return [...total].sort((a, b) => b[1] - a[1])[0];
}

/** Looks over a stretch of readings and names the likely causes, worst first. */
export function diagnose(samples: Sample[], latency: (number | null)[]): Verdict[] {
  if (samples.length === 0) return [];
  const out: Verdict[] = [];
  const last = samples[samples.length - 1];

  const cpu = avg(samples.map((s) => s.cpu));
  const busiest = byName(samples, "cpu");
  if (cpu > 70) {
    out.push({
      title: "your processor is working hard",
      detail: `it averaged ${cpu.toFixed(0)}%${busiest ? `. ${busiest[0]} used the most (${busiest[1].toFixed(0)}%)` : ""}`,
    });
  } else if (busiest && busiest[1] > 25) {
    out.push({ title: `${busiest[0]} is hogging the processor`, detail: `it averaged ${busiest[1].toFixed(0)}% on its own` });
  }

  const memory = avg(samples.map((s) => s.memoryUsed / s.memoryTotal));
  if (memory > 0.85) {
    const top = byName(samples, "memory");
    out.push({
      title: "you're running out of memory",
      detail: `${Math.round(memory * 100)}% was in use${top ? `. ${top[0]} takes the most (${bytes(top[1])})` : ""}`,
    });
  }

  for (const d of last.disks) {
    if (d.free / d.total < 0.1 && d.free < 30 * GB) {
      out.push({ title: `drive ${d.mount} is nearly full`, detail: `only ${bytes(d.free)} free. windows slows down without spare room` });
    }
  }

  const ok = latency.filter((x): x is number => x !== null);
  const failed = latency.length - ok.length;
  if (failed >= 2) out.push({ title: "your connection is dropping", detail: `${failed} of ${latency.length} connection tests failed` });
  else if (ok.length && avg(ok) > 150) out.push({ title: "your connection is laggy", detail: `responses took about ${Math.round(avg(ok))} ms` });

  if (last.uptime > 7 * 86400) {
    out.push({ title: "your pc hasn't restarted in a while", detail: `it's been ${Math.floor(last.uptime / 86400)} days. a restart often helps` });
  }
  return out;
}
