import type { Sample } from "./api";
import { bytes } from "./format";

export interface Finding {
  id: string;
  title: string;
  detail: string;
  page: "processes" | "network" | "storage";
}

const GB = 1024 ** 3;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/** Turns readings into plain-language problems. Short spikes are ignored on purpose. */
export function findings(sample: Sample, cpu: number[], latency: (number | null)[]): Finding[] {
  const out: Finding[] = [];

  const recentCpu = cpu.slice(-15);
  if (recentCpu.length >= 15 && avg(recentCpu) > 85) {
    const top = [...sample.processes].sort((a, b) => b.cpu - a.cpu)[0];
    out.push({
      id: "cpu",
      title: "The processor has been very busy for a while",
      detail: top ? `${top.name} is using the most (${top.cpu.toFixed(0)}%).` : "",
      page: "processes",
    });
  }

  if (sample.memoryUsed / sample.memoryTotal > 0.9) {
    const top = [...sample.processes].sort((a, b) => b.memory - a.memory)[0];
    out.push({
      id: "memory",
      title: "Memory is almost full",
      detail: top ? `${top.name} is using the most (${bytes(top.memory)}). Closing programs will help.` : "",
      page: "processes",
    });
  }

  for (const d of sample.disks) {
    const used = 1 - d.free / d.total;
    // a large drive at 91% still has plenty of room, so also require little free space
    if (used > 0.9 && d.free < 100 * GB) {
      out.push({
        id: `disk-${d.mount}`,
        title: `Drive ${d.mount} is ${Math.round(used * 100)}% full`,
        detail: `${bytes(d.free)} free. See what is taking up the space.`,
        page: "storage",
      });
    }
  }

  const recent = latency.slice(-20);
  if (recent.length >= 5) {
    const failed = recent.filter((x) => x === null).length;
    const ok = recent.filter((x): x is number => x !== null);
    if (failed === recent.length) {
      out.push({ id: "offline", title: "No internet connection", detail: "Every recent connection test failed.", page: "network" });
    } else if (failed >= 3) {
      out.push({ id: "loss", title: "The connection is unstable", detail: `${failed} of the last ${recent.length} tests failed.`, page: "network" });
    } else if (avg(ok) > 150) {
      out.push({ id: "slow", title: "The connection is slow to respond", detail: `About ${Math.round(avg(ok))} ms per test.`, page: "network" });
    }
  }

  return out;
}
