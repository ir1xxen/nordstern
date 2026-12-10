import { useEffect, useRef, useState } from "react";
import { call } from "../lib/api";

export interface Drop {
  /** when the connection stopped answering */
  at: number;
  seconds: number;
  /** "home" if the router did not answer either, "outside" if it did, missing if it could not tell */
  where?: "home" | "outside";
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
  const run = useRef({ seen: latency, start: 0, fails: 0, last: 0, where: undefined as Drop["where"] });
  // some routers never answer, so their silence only counts once they have answered before
  const answers = useRef(false);
  useEffect(() => {
    call<string>("router")
      .then((r) => (answers.current ||= r === "ok"))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const r = run.current;
    if (latency === r.seen || latency.length === 0) return;
    const now = Date.now();
    // a long silence means the pc was asleep, which is not an outage
    if (now - r.last > 60_000) r.fails = 0;
    r.seen = latency;
    r.last = now;

    if (latency[latency.length - 1] === null) {
      if (r.fails === 0) {
        r.start = now;
        r.where = undefined;
      }
      r.fails += 1;
      if (r.fails === 2) {
        setDownSince(r.start);
        call<string>("router")
          .then((a) => {
            if (a === "ok") {
              answers.current = true;
              r.where = "outside";
            } else if (a === "none" || (a === "silent" && answers.current)) r.where = "home";
          })
          .catch(() => {});
      }
      return;
    }
    if (r.fails >= 2) {
      const drop = { at: r.start, seconds: Math.round((now - r.start) / 1000), where: r.where };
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
