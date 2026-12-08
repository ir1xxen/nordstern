import { useEffect, useRef, useState } from "react";

export interface Drop {
  /** when the connection stopped answering */
  at: number;
  seconds: number;
}

const KEY = "nova.drops";

function load(): Drop[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Records every stretch of two or more failed connection tests, newest first. */
export function useDrops(latency: (number | null)[]): { drops: Drop[]; downSince: number | null } {
  const [drops, setDrops] = useState(load);
  const [downSince, setDownSince] = useState<number | null>(null);
  const run = useRef({ seen: latency, start: 0, fails: 0, last: 0 });

  useEffect(() => {
    const r = run.current;
    if (latency === r.seen || latency.length === 0) return;
    const now = Date.now();
    // a long silence means the pc was asleep, which is not an outage
    if (now - r.last > 60_000) r.fails = 0;
    r.seen = latency;
    r.last = now;

    if (latency[latency.length - 1] === null) {
      if (r.fails === 0) r.start = now;
      r.fails += 1;
      if (r.fails === 2) setDownSince(r.start);
      return;
    }
    if (r.fails >= 2) {
      const drop = { at: r.start, seconds: Math.round((now - r.start) / 1000) };
      setDrops((d) => {
        const next = [drop, ...d].slice(0, 100);
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      });
    }
    r.fails = 0;
    setDownSince(null);
  }, [latency]);

  return { drops, downSince };
}
