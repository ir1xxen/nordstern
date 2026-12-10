/** Free space noted once a day, to see how fast each drive is filling. */
import type { Disk } from "./api";

const KEY = "nova.space";
const GB = 1024 ** 3;
const DAY = 86_400_000;
type Notes = Record<string, [day: number, free: number][]>;

function load(): Notes {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function noteSpace(disks: Disk[]) {
  const notes = load();
  const today = Math.floor(Date.now() / DAY);
  let changed = false;
  for (const d of disks) {
    const list = notes[d.mount] ?? [];
    if (list[list.length - 1]?.[0] === today) continue;
    notes[d.mount] = [...list, [today, d.free] as [number, number]].slice(-30);
    changed = true;
  }
  if (changed) localStorage.setItem(KEY, JSON.stringify(notes));
}

/** "full in about 3 weeks", or nothing without enough days or a real downward trend */
export function forecast(disk: Disk): string {
  const today = Math.floor(Date.now() / DAY);
  const first = load()[disk.mount]?.find(([day]) => today - day <= 14);
  if (!first || today - first[0] < 4) return "";
  const perDay = (first[1] - disk.free) / (today - first[0]);
  const days = disk.free / perDay;
  if (perDay < 0.2 * GB || days > 90) return "";
  return days < 14 ? `full in about ${Math.max(1, Math.round(days))} days at this pace` : `full in about ${Math.round(days / 7)} weeks at this pace`;
}
